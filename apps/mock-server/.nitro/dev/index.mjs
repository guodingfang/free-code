import process from 'node:process';globalThis._importMeta_={url:import.meta.url,env:process.env};import { tmpdir } from 'node:os';
import { Server } from 'node:http';
import path, { resolve, dirname, join } from 'node:path';
import nodeCrypto, { randomBytes } from 'node:crypto';
import { parentPort, threadId } from 'node:worker_threads';
import { defineEventHandler, handleCacheHeaders, splitCookiesString, createEvent, fetchWithEvent, isEvent, eventHandler, setHeaders, createError, sendRedirect, proxyRequest, getRequestURL, getRequestHeader, getResponseHeader, getRequestHeaders, setResponseHeaders, setResponseStatus, send, removeResponseHeader, appendResponseHeader, setResponseHeader, getHeader, createApp, createRouter as createRouter$1, toNodeListener, lazyEventHandler, getRouterParam, readBody, getQuery as getQuery$1, getRouterParams } from 'file://D:/work/frame/free-code/node_modules/.pnpm/h3@1.15.11/node_modules/h3/dist/index.mjs';
import destr from 'file://D:/work/frame/free-code/node_modules/.pnpm/destr@2.0.5/node_modules/destr/dist/index.mjs';
import { createHooks } from 'file://D:/work/frame/free-code/node_modules/.pnpm/hookable@5.5.3/node_modules/hookable/dist/index.mjs';
import { createFetch, Headers as Headers$1 } from 'file://D:/work/frame/free-code/node_modules/.pnpm/ofetch@1.5.1/node_modules/ofetch/dist/node.mjs';
import { fetchNodeRequestHandler, callNodeRequestHandler } from 'file://D:/work/frame/free-code/node_modules/.pnpm/node-mock-http@1.0.5/node_modules/node-mock-http/dist/index.mjs';
import { parseURL, withoutBase, joinURL, getQuery, withQuery, decodePath, withLeadingSlash, withoutTrailingSlash } from 'file://D:/work/frame/free-code/node_modules/.pnpm/ufo@1.6.4/node_modules/ufo/dist/index.mjs';
import { createStorage, prefixStorage } from 'file://D:/work/frame/free-code/node_modules/.pnpm/unstorage@1.17.5_db0@0.3.4_ioredis@5.11.1/node_modules/unstorage/dist/index.mjs';
import unstorage_47drivers_47fs from 'file://D:/work/frame/free-code/node_modules/.pnpm/unstorage@1.17.5_db0@0.3.4_ioredis@5.11.1/node_modules/unstorage/drivers/fs.mjs';
import { digest } from 'file://D:/work/frame/free-code/node_modules/.pnpm/ohash@2.0.11/node_modules/ohash/dist/index.mjs';
import { klona } from 'file://D:/work/frame/free-code/node_modules/.pnpm/klona@2.0.6/node_modules/klona/dist/index.mjs';
import defu, { defuFn } from 'file://D:/work/frame/free-code/node_modules/.pnpm/defu@6.1.7/node_modules/defu/dist/defu.mjs';
import { snakeCase } from 'file://D:/work/frame/free-code/node_modules/.pnpm/scule@1.3.0/node_modules/scule/dist/index.mjs';
import { toRouteMatcher, createRouter } from 'file://D:/work/frame/free-code/node_modules/.pnpm/radix3@1.1.2/node_modules/radix3/dist/index.mjs';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import consola from 'file://D:/work/frame/free-code/node_modules/.pnpm/consola@3.4.2/node_modules/consola/dist/index.mjs';
import { ErrorParser } from 'file://D:/work/frame/free-code/node_modules/.pnpm/youch-core@0.3.3/node_modules/youch-core/build/index.js';
import { Youch } from 'file://D:/work/frame/free-code/node_modules/.pnpm/youch@4.1.1/node_modules/youch/build/index.js';
import { SourceMapConsumer } from 'file://D:/work/frame/free-code/node_modules/.pnpm/source-map@0.7.6/node_modules/source-map/source-map.js';
import { promises } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname as dirname$1, resolve as resolve$1 } from 'file://D:/work/frame/free-code/node_modules/.pnpm/pathe@2.0.3/node_modules/pathe/dist/index.mjs';

const serverAssets = [{"baseName":"server","dir":"D:/work/frame/free-code/apps/mock-server/assets"}];

const assets$1 = createStorage();

for (const asset of serverAssets) {
  assets$1.mount(asset.baseName, unstorage_47drivers_47fs({ base: asset.dir, ignore: (asset?.ignore || []) }));
}

const storage = createStorage({});

storage.mount('/assets', assets$1);

storage.mount('root', unstorage_47drivers_47fs({"driver":"fs","readOnly":true,"base":"D:/work/frame/free-code/apps/mock-server"}));
storage.mount('src', unstorage_47drivers_47fs({"driver":"fs","readOnly":true,"base":"D:/work/frame/free-code/apps/mock-server"}));
storage.mount('build', unstorage_47drivers_47fs({"driver":"fs","readOnly":false,"base":"D:/work/frame/free-code/apps/mock-server/.nitro"}));
storage.mount('cache', unstorage_47drivers_47fs({"driver":"fs","readOnly":false,"base":"D:/work/frame/free-code/apps/mock-server/.nitro/cache"}));
storage.mount('data', unstorage_47drivers_47fs({"driver":"fs","base":"D:/work/frame/free-code/apps/mock-server/.data/kv"}));

function useStorage(base = "") {
  return base ? prefixStorage(storage, base) : storage;
}

const Hasher = /* @__PURE__ */ (() => {
  class Hasher2 {
    buff = "";
    #context = /* @__PURE__ */ new Map();
    write(str) {
      this.buff += str;
    }
    dispatch(value) {
      const type = value === null ? "null" : typeof value;
      return this[type](value);
    }
    object(object) {
      if (object && typeof object.toJSON === "function") {
        return this.object(object.toJSON());
      }
      const objString = Object.prototype.toString.call(object);
      let objType = "";
      const objectLength = objString.length;
      objType = objectLength < 10 ? "unknown:[" + objString + "]" : objString.slice(8, objectLength - 1);
      objType = objType.toLowerCase();
      let objectNumber = null;
      if ((objectNumber = this.#context.get(object)) === void 0) {
        this.#context.set(object, this.#context.size);
      } else {
        return this.dispatch("[CIRCULAR:" + objectNumber + "]");
      }
      if (typeof Buffer !== "undefined" && Buffer.isBuffer && Buffer.isBuffer(object)) {
        this.write("buffer:");
        return this.write(object.toString("utf8"));
      }
      if (objType !== "object" && objType !== "function" && objType !== "asyncfunction") {
        if (this[objType]) {
          this[objType](object);
        } else {
          this.unknown(object, objType);
        }
      } else {
        const keys = Object.keys(object).sort();
        const extraKeys = [];
        this.write("object:" + (keys.length + extraKeys.length) + ":");
        const dispatchForKey = (key) => {
          this.dispatch(key);
          this.write(":");
          this.dispatch(object[key]);
          this.write(",");
        };
        for (const key of keys) {
          dispatchForKey(key);
        }
        for (const key of extraKeys) {
          dispatchForKey(key);
        }
      }
    }
    array(arr, unordered) {
      unordered = unordered === void 0 ? false : unordered;
      this.write("array:" + arr.length + ":");
      if (!unordered || arr.length <= 1) {
        for (const entry of arr) {
          this.dispatch(entry);
        }
        return;
      }
      const contextAdditions = /* @__PURE__ */ new Map();
      const entries = arr.map((entry) => {
        const hasher = new Hasher2();
        hasher.dispatch(entry);
        for (const [key, value] of hasher.#context) {
          contextAdditions.set(key, value);
        }
        return hasher.toString();
      });
      this.#context = contextAdditions;
      entries.sort();
      return this.array(entries, false);
    }
    date(date) {
      return this.write("date:" + date.toJSON());
    }
    symbol(sym) {
      return this.write("symbol:" + sym.toString());
    }
    unknown(value, type) {
      this.write(type);
      if (!value) {
        return;
      }
      this.write(":");
      if (value && typeof value.entries === "function") {
        return this.array(
          [...value.entries()],
          true
          /* ordered */
        );
      }
    }
    error(err) {
      return this.write("error:" + err.toString());
    }
    boolean(bool) {
      return this.write("bool:" + bool);
    }
    string(string) {
      this.write("string:" + string.length + ":");
      this.write(string);
    }
    function(fn) {
      this.write("fn:");
      if (isNativeFunction(fn)) {
        this.dispatch("[native]");
      } else {
        this.dispatch(fn.toString());
      }
    }
    number(number) {
      return this.write("number:" + number);
    }
    null() {
      return this.write("Null");
    }
    undefined() {
      return this.write("Undefined");
    }
    regexp(regex) {
      return this.write("regex:" + regex.toString());
    }
    arraybuffer(arr) {
      this.write("arraybuffer:");
      return this.dispatch(new Uint8Array(arr));
    }
    url(url) {
      return this.write("url:" + url.toString());
    }
    map(map) {
      this.write("map:");
      const arr = [...map];
      return this.array(arr, false);
    }
    set(set) {
      this.write("set:");
      const arr = [...set];
      return this.array(arr, false);
    }
    bigint(number) {
      return this.write("bigint:" + number.toString());
    }
  }
  for (const type of [
    "uint8array",
    "uint8clampedarray",
    "unt8array",
    "uint16array",
    "unt16array",
    "uint32array",
    "unt32array",
    "float32array",
    "float64array"
  ]) {
    Hasher2.prototype[type] = function(arr) {
      this.write(type + ":");
      return this.array([...arr], false);
    };
  }
  function isNativeFunction(f) {
    if (typeof f !== "function") {
      return false;
    }
    return Function.prototype.toString.call(f).slice(
      -15
      /* "[native code] }".length */
    ) === "[native code] }";
  }
  return Hasher2;
})();
function serialize(object) {
  const hasher = new Hasher();
  hasher.dispatch(object);
  return hasher.buff;
}
function hash(value) {
  return digest(typeof value === "string" ? value : serialize(value)).replace(/[-_]/g, "").slice(0, 10);
}

function defaultCacheOptions() {
  return {
    name: "_",
    base: "/cache",
    swr: true,
    maxAge: 1
  };
}
function defineCachedFunction(fn, opts = {}) {
  opts = { ...defaultCacheOptions(), ...opts };
  const pending = {};
  const group = opts.group || "nitro/functions";
  const name = opts.name || fn.name || "_";
  const integrity = opts.integrity || hash([fn, opts]);
  const validate = opts.validate || ((entry) => entry.value !== void 0);
  async function get(key, resolver, shouldInvalidateCache, event) {
    const cacheKey = [opts.base, group, name, key + ".json"].filter(Boolean).join(":").replace(/:\/$/, ":index");
    let entry = await useStorage().getItem(cacheKey).catch((error) => {
      console.error(`[cache] Cache read error.`, error);
      useNitroApp().captureError(error, { event, tags: ["cache"] });
    }) || {};
    if (typeof entry !== "object") {
      entry = {};
      const error = new Error("Malformed data read from cache.");
      console.error("[cache]", error);
      useNitroApp().captureError(error, { event, tags: ["cache"] });
    }
    const ttl = (opts.maxAge ?? 0) * 1e3;
    if (ttl) {
      entry.expires = Date.now() + ttl;
    }
    const expired = shouldInvalidateCache || entry.integrity !== integrity || ttl && Date.now() - (entry.mtime || 0) > ttl || validate(entry) === false;
    const _resolve = async () => {
      const isPending = pending[key];
      if (!isPending) {
        if (entry.value !== void 0 && (opts.staleMaxAge || 0) >= 0 && opts.swr === false) {
          entry.value = void 0;
          entry.integrity = void 0;
          entry.mtime = void 0;
          entry.expires = void 0;
        }
        pending[key] = Promise.resolve(resolver());
      }
      try {
        entry.value = await pending[key];
      } catch (error) {
        if (!isPending) {
          delete pending[key];
        }
        throw error;
      }
      if (!isPending) {
        entry.mtime = Date.now();
        entry.integrity = integrity;
        delete pending[key];
        if (validate(entry) !== false) {
          let setOpts;
          if (opts.maxAge && !opts.swr) {
            setOpts = { ttl: opts.maxAge };
          }
          const promise = useStorage().setItem(cacheKey, entry, setOpts).catch((error) => {
            console.error(`[cache] Cache write error.`, error);
            useNitroApp().captureError(error, { event, tags: ["cache"] });
          });
          if (event?.waitUntil) {
            event.waitUntil(promise);
          }
        }
      }
    };
    const _resolvePromise = expired ? _resolve() : Promise.resolve();
    if (entry.value === void 0) {
      await _resolvePromise;
    } else if (expired && event && event.waitUntil) {
      event.waitUntil(_resolvePromise);
    }
    if (opts.swr && validate(entry) !== false) {
      _resolvePromise.catch((error) => {
        console.error(`[cache] SWR handler error.`, error);
        useNitroApp().captureError(error, { event, tags: ["cache"] });
      });
      return entry;
    }
    return _resolvePromise.then(() => entry);
  }
  return async (...args) => {
    const shouldBypassCache = await opts.shouldBypassCache?.(...args);
    if (shouldBypassCache) {
      return fn(...args);
    }
    const key = await (opts.getKey || getKey)(...args);
    const shouldInvalidateCache = await opts.shouldInvalidateCache?.(...args);
    const entry = await get(
      key,
      () => fn(...args),
      shouldInvalidateCache,
      args[0] && isEvent(args[0]) ? args[0] : void 0
    );
    let value = entry.value;
    if (opts.transform) {
      value = await opts.transform(entry, ...args) || value;
    }
    return value;
  };
}
function cachedFunction(fn, opts = {}) {
  return defineCachedFunction(fn, opts);
}
function getKey(...args) {
  return args.length > 0 ? hash(args) : "";
}
function escapeKey(key) {
  return String(key).replace(/\W/g, "");
}
function defineCachedEventHandler(handler, opts = defaultCacheOptions()) {
  const variableHeaderNames = (opts.varies || []).filter(Boolean).map((h) => h.toLowerCase()).sort();
  const _opts = {
    ...opts,
    getKey: async (event) => {
      const customKey = await opts.getKey?.(event);
      if (customKey) {
        return escapeKey(customKey);
      }
      const _path = event.node.req.originalUrl || event.node.req.url || event.path;
      let _pathname;
      try {
        _pathname = escapeKey(decodeURI(parseURL(_path).pathname)).slice(0, 16) || "index";
      } catch {
        _pathname = "-";
      }
      const _hashedPath = `${_pathname}.${hash(_path)}`;
      const _headers = variableHeaderNames.map((header) => [header, event.node.req.headers[header]]).map(([name, value]) => `${escapeKey(name)}.${hash(value)}`);
      return [_hashedPath, ..._headers].join(":");
    },
    validate: (entry) => {
      if (!entry.value) {
        return false;
      }
      if (entry.value.code >= 400) {
        return false;
      }
      if (entry.value.body === void 0) {
        return false;
      }
      if (entry.value.headers.etag === "undefined" || entry.value.headers["last-modified"] === "undefined") {
        return false;
      }
      return true;
    },
    group: opts.group || "nitro/handlers",
    integrity: opts.integrity || hash([handler, opts])
  };
  const _cachedHandler = cachedFunction(
    async (incomingEvent) => {
      const variableHeaders = {};
      for (const header of variableHeaderNames) {
        const value = incomingEvent.node.req.headers[header];
        if (value !== void 0) {
          variableHeaders[header] = value;
        }
      }
      const reqProxy = cloneWithProxy(incomingEvent.node.req, {
        headers: variableHeaders
      });
      const resHeaders = {};
      let _resSendBody;
      const resProxy = cloneWithProxy(incomingEvent.node.res, {
        statusCode: 200,
        writableEnded: false,
        writableFinished: false,
        headersSent: false,
        closed: false,
        getHeader(name) {
          return resHeaders[name];
        },
        setHeader(name, value) {
          resHeaders[name] = value;
          return this;
        },
        getHeaderNames() {
          return Object.keys(resHeaders);
        },
        hasHeader(name) {
          return name in resHeaders;
        },
        removeHeader(name) {
          delete resHeaders[name];
        },
        getHeaders() {
          return resHeaders;
        },
        end(chunk, arg2, arg3) {
          if (typeof chunk === "string") {
            _resSendBody = chunk;
          }
          if (typeof arg2 === "function") {
            arg2();
          }
          if (typeof arg3 === "function") {
            arg3();
          }
          return this;
        },
        write(chunk, arg2, arg3) {
          if (typeof chunk === "string") {
            _resSendBody = chunk;
          }
          if (typeof arg2 === "function") {
            arg2(void 0);
          }
          if (typeof arg3 === "function") {
            arg3();
          }
          return true;
        },
        writeHead(statusCode, headers2) {
          this.statusCode = statusCode;
          if (headers2) {
            if (Array.isArray(headers2) || typeof headers2 === "string") {
              throw new TypeError("Raw headers  is not supported.");
            }
            for (const header in headers2) {
              const value = headers2[header];
              if (value !== void 0) {
                this.setHeader(
                  header,
                  value
                );
              }
            }
          }
          return this;
        }
      });
      const event = createEvent(reqProxy, resProxy);
      event.fetch = (url, fetchOptions) => fetchWithEvent(event, url, fetchOptions, {
        fetch: useNitroApp().localFetch
      });
      event.$fetch = (url, fetchOptions) => fetchWithEvent(event, url, fetchOptions, {
        fetch: globalThis.$fetch
      });
      event.waitUntil = incomingEvent.waitUntil;
      event.context = incomingEvent.context;
      event.context.cache = {
        options: _opts
      };
      const body = await handler(event) || _resSendBody;
      const headers = event.node.res.getHeaders();
      headers.etag = String(
        headers.Etag || headers.etag || `W/"${hash(body)}"`
      );
      headers["last-modified"] = String(
        headers["Last-Modified"] || headers["last-modified"] || (/* @__PURE__ */ new Date()).toUTCString()
      );
      const cacheControl = [];
      if (opts.swr) {
        if (opts.maxAge) {
          cacheControl.push(`s-maxage=${opts.maxAge}`);
        }
        if (opts.staleMaxAge) {
          cacheControl.push(`stale-while-revalidate=${opts.staleMaxAge}`);
        } else {
          cacheControl.push("stale-while-revalidate");
        }
      } else if (opts.maxAge) {
        cacheControl.push(`max-age=${opts.maxAge}`);
      }
      if (cacheControl.length > 0) {
        headers["cache-control"] = cacheControl.join(", ");
      }
      const cacheEntry = {
        code: event.node.res.statusCode,
        headers,
        body
      };
      return cacheEntry;
    },
    _opts
  );
  return defineEventHandler(async (event) => {
    if (opts.headersOnly) {
      if (handleCacheHeaders(event, { maxAge: opts.maxAge })) {
        return;
      }
      return handler(event);
    }
    const response = await _cachedHandler(
      event
    );
    if (event.node.res.headersSent || event.node.res.writableEnded) {
      return response.body;
    }
    if (handleCacheHeaders(event, {
      modifiedTime: new Date(response.headers["last-modified"]),
      etag: response.headers.etag,
      maxAge: opts.maxAge
    })) {
      return;
    }
    event.node.res.statusCode = response.code;
    for (const name in response.headers) {
      const value = response.headers[name];
      if (name === "set-cookie") {
        event.node.res.appendHeader(
          name,
          splitCookiesString(value)
        );
      } else {
        if (value !== void 0) {
          event.node.res.setHeader(name, value);
        }
      }
    }
    return response.body;
  });
}
function cloneWithProxy(obj, overrides) {
  return new Proxy(obj, {
    get(target, property, receiver) {
      if (property in overrides) {
        return overrides[property];
      }
      return Reflect.get(target, property, receiver);
    },
    set(target, property, value, receiver) {
      if (property in overrides) {
        overrides[property] = value;
        return true;
      }
      return Reflect.set(target, property, value, receiver);
    }
  });
}
const cachedEventHandler = defineCachedEventHandler;

const inlineAppConfig = {};



const appConfig = defuFn(inlineAppConfig);

function getEnv(key, opts) {
  const envKey = snakeCase(key).toUpperCase();
  return destr(
    process.env[opts.prefix + envKey] ?? process.env[opts.altPrefix + envKey]
  );
}
function _isObject(input) {
  return typeof input === "object" && !Array.isArray(input);
}
function applyEnv(obj, opts, parentKey = "") {
  for (const key in obj) {
    const subKey = parentKey ? `${parentKey}_${key}` : key;
    const envValue = getEnv(subKey, opts);
    if (_isObject(obj[key])) {
      if (_isObject(envValue)) {
        obj[key] = { ...obj[key], ...envValue };
        applyEnv(obj[key], opts, subKey);
      } else if (envValue === void 0) {
        applyEnv(obj[key], opts, subKey);
      } else {
        obj[key] = envValue ?? obj[key];
      }
    } else {
      obj[key] = envValue ?? obj[key];
    }
    if (opts.envExpansion && typeof obj[key] === "string") {
      obj[key] = _expandFromEnv(obj[key]);
    }
  }
  return obj;
}
const envExpandRx = /\{\{([^{}]*)\}\}/g;
function _expandFromEnv(value) {
  return value.replace(envExpandRx, (match, key) => {
    return process.env[key] || match;
  });
}

const _inlineRuntimeConfig = {
  "app": {
    "baseURL": "/"
  },
  "nitro": {
    "routeRules": {}
  }
};
const envOptions = {
  prefix: "NITRO_",
  altPrefix: _inlineRuntimeConfig.nitro.envPrefix ?? process.env.NITRO_ENV_PREFIX ?? "_",
  envExpansion: _inlineRuntimeConfig.nitro.envExpansion ?? process.env.NITRO_ENV_EXPANSION ?? false
};
const _sharedRuntimeConfig = _deepFreeze(
  applyEnv(klona(_inlineRuntimeConfig), envOptions)
);
function useRuntimeConfig(event) {
  {
    return _sharedRuntimeConfig;
  }
}
_deepFreeze(klona(appConfig));
function _deepFreeze(object) {
  const propNames = Object.getOwnPropertyNames(object);
  for (const name of propNames) {
    const value = object[name];
    if (value && typeof value === "object") {
      _deepFreeze(value);
    }
  }
  return Object.freeze(object);
}
new Proxy(/* @__PURE__ */ Object.create(null), {
  get: (_, prop) => {
    console.warn(
      "Please use `useRuntimeConfig()` instead of accessing config directly."
    );
    const runtimeConfig = useRuntimeConfig();
    if (prop in runtimeConfig) {
      return runtimeConfig[prop];
    }
    return void 0;
  }
});

function isPathInScope(pathname, base) {
  let canonical;
  try {
    const pre = pathname.replace(/%2f/gi, "/").replace(/%5c/gi, "\\");
    canonical = new URL(pre, "http://_").pathname;
  } catch {
    return false;
  }
  return !base || canonical === base || canonical.startsWith(base + "/");
}

const config = useRuntimeConfig();
const _routeRulesMatcher = toRouteMatcher(
  createRouter({ routes: config.nitro.routeRules })
);
function createRouteRulesHandler(ctx) {
  return eventHandler((event) => {
    const routeRules = getRouteRules(event);
    if (routeRules.headers) {
      setHeaders(event, routeRules.headers);
    }
    if (routeRules.redirect) {
      let target = routeRules.redirect.to;
      if (target.endsWith("/**")) {
        let targetPath = event.path;
        const strpBase = routeRules.redirect._redirectStripBase;
        if (strpBase) {
          if (!isPathInScope(event.path.split("?")[0], strpBase)) {
            throw createError({ statusCode: 400 });
          }
          targetPath = withoutBase(targetPath, strpBase);
        } else if (targetPath.startsWith("//")) {
          targetPath = targetPath.replace(/^\/+/, "/");
        }
        target = joinURL(target.slice(0, -3), targetPath);
      } else if (event.path.includes("?")) {
        const query = getQuery(event.path);
        target = withQuery(target, query);
      }
      return sendRedirect(event, target, routeRules.redirect.statusCode);
    }
    if (routeRules.proxy) {
      let target = routeRules.proxy.to;
      if (target.endsWith("/**")) {
        let targetPath = event.path;
        const strpBase = routeRules.proxy._proxyStripBase;
        if (strpBase) {
          if (!isPathInScope(event.path.split("?")[0], strpBase)) {
            throw createError({ statusCode: 400 });
          }
          targetPath = withoutBase(targetPath, strpBase);
        } else if (targetPath.startsWith("//")) {
          targetPath = targetPath.replace(/^\/+/, "/");
        }
        target = joinURL(target.slice(0, -3), targetPath);
      } else if (event.path.includes("?")) {
        const query = getQuery(event.path);
        target = withQuery(target, query);
      }
      return proxyRequest(event, target, {
        fetch: ctx.localFetch,
        ...routeRules.proxy
      });
    }
  });
}
function getRouteRules(event) {
  event.context._nitro = event.context._nitro || {};
  if (!event.context._nitro.routeRules) {
    event.context._nitro.routeRules = getRouteRulesForPath(
      withoutBase(event.path.split("?")[0], useRuntimeConfig().app.baseURL)
    );
  }
  return event.context._nitro.routeRules;
}
function getRouteRulesForPath(path) {
  return defu({}, ..._routeRulesMatcher.matchAll(path).reverse());
}

function _captureError(error, type) {
  console.error(`[${type}]`, error);
  useNitroApp().captureError(error, { tags: [type] });
}
function trapUnhandledNodeErrors() {
  process.on(
    "unhandledRejection",
    (error) => _captureError(error, "unhandledRejection")
  );
  process.on(
    "uncaughtException",
    (error) => _captureError(error, "uncaughtException")
  );
}
function joinHeaders(value) {
  return Array.isArray(value) ? value.join(", ") : String(value);
}
function normalizeFetchResponse(response) {
  if (!response.headers.has("set-cookie")) {
    return response;
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: normalizeCookieHeaders(response.headers)
  });
}
function normalizeCookieHeader(header = "") {
  return splitCookiesString(joinHeaders(header));
}
function normalizeCookieHeaders(headers) {
  const outgoingHeaders = new Headers();
  for (const [name, header] of headers) {
    if (name === "set-cookie") {
      for (const cookie of normalizeCookieHeader(header)) {
        outgoingHeaders.append("set-cookie", cookie);
      }
    } else {
      outgoingHeaders.set(name, joinHeaders(header));
    }
  }
  return outgoingHeaders;
}

function defineNitroErrorHandler(handler) {
  return handler;
}

const errorHandler$0 = defineNitroErrorHandler(
  async function defaultNitroErrorHandler(error, event) {
    const res = await defaultHandler(error, event);
    if (!event.node?.res.headersSent) {
      setResponseHeaders(event, res.headers);
    }
    setResponseStatus(event, res.status, res.statusText);
    return send(
      event,
      typeof res.body === "string" ? res.body : JSON.stringify(res.body, null, 2)
    );
  }
);
async function defaultHandler(error, event, opts) {
  const isSensitive = error.unhandled || error.fatal;
  const statusCode = error.statusCode || 500;
  const statusMessage = error.statusMessage || "Server Error";
  const url = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true });
  if (statusCode === 404) {
    const baseURL = "/";
    if (/^\/[^/]/.test(baseURL) && !url.pathname.startsWith(baseURL)) {
      const redirectTo = `${baseURL}${url.pathname.slice(1)}${url.search}`;
      return {
        status: 302,
        statusText: "Found",
        headers: { location: redirectTo },
        body: `Redirecting...`
      };
    }
  }
  await loadStackTrace(error).catch(consola.error);
  const youch = new Youch();
  if (isSensitive && !opts?.silent) {
    const tags = [error.unhandled && "[unhandled]", error.fatal && "[fatal]"].filter(Boolean).join(" ");
    const ansiError = await (await youch.toANSI(error)).replaceAll(process.cwd(), ".");
    consola.error(
      `[request error] ${tags} [${event.method}] ${url}

`,
      ansiError
    );
  }
  const useJSON = opts?.json ?? !getRequestHeader(event, "accept")?.includes("text/html");
  const headers = {
    "content-type": useJSON ? "application/json" : "text/html",
    // Prevent browser from guessing the MIME types of resources.
    "x-content-type-options": "nosniff",
    // Prevent error page from being embedded in an iframe
    "x-frame-options": "DENY",
    // Prevent browsers from sending the Referer header
    "referrer-policy": "no-referrer",
    // Disable the execution of any js
    "content-security-policy": "script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self';"
  };
  if (statusCode === 404 || !getResponseHeader(event, "cache-control")) {
    headers["cache-control"] = "no-cache";
  }
  const body = useJSON ? {
    error: true,
    url,
    statusCode,
    statusMessage,
    message: error.message,
    data: error.data,
    stack: error.stack?.split("\n").map((line) => line.trim())
  } : await youch.toHTML(error, {
    request: {
      url: url.href,
      method: event.method,
      headers: getRequestHeaders(event)
    }
  });
  return {
    status: statusCode,
    statusText: statusMessage,
    headers,
    body
  };
}
async function loadStackTrace(error) {
  if (!(error instanceof Error)) {
    return;
  }
  const parsed = await new ErrorParser().defineSourceLoader(sourceLoader).parse(error);
  const stack = error.message + "\n" + parsed.frames.map((frame) => fmtFrame(frame)).join("\n");
  Object.defineProperty(error, "stack", { value: stack });
  if (error.cause) {
    await loadStackTrace(error.cause).catch(consola.error);
  }
}
async function sourceLoader(frame) {
  if (!frame.fileName || frame.fileType !== "fs" || frame.type === "native") {
    return;
  }
  if (frame.type === "app") {
    const rawSourceMap = await readFile(`${frame.fileName}.map`, "utf8").catch(() => {
    });
    if (rawSourceMap) {
      const consumer = await new SourceMapConsumer(rawSourceMap);
      const originalPosition = consumer.originalPositionFor({ line: frame.lineNumber, column: frame.columnNumber });
      if (originalPosition.source && originalPosition.line) {
        frame.fileName = resolve(dirname(frame.fileName), originalPosition.source);
        frame.lineNumber = originalPosition.line;
        frame.columnNumber = originalPosition.column || 0;
      }
    }
  }
  const contents = await readFile(frame.fileName, "utf8").catch(() => {
  });
  return contents ? { contents } : void 0;
}
function fmtFrame(frame) {
  if (frame.type === "native") {
    return frame.raw;
  }
  const src = `${frame.fileName || ""}:${frame.lineNumber}:${frame.columnNumber})`;
  return frame.functionName ? `at ${frame.functionName} (${src}` : `at ${src}`;
}

const errorHandlers = [errorHandler$0];

async function errorHandler(error, event) {
  for (const handler of errorHandlers) {
    try {
      await handler(error, event, { defaultHandler });
      if (event.handled) {
        return; // Response handled
      }
    } catch(error) {
      // Handler itself thrown, log and continue
      console.error(error);
    }
  }
  // H3 will handle fallback
}

const plugins = [
  
];

const assets = {};

function readAsset (id) {
  const serverDir = dirname$1(fileURLToPath(globalThis._importMeta_.url));
  return promises.readFile(resolve$1(serverDir, assets[id].path))
}

const publicAssetBases = {};

function isPublicAssetURL(id = '') {
  if (assets[id]) {
    return true
  }
  for (const base in publicAssetBases) {
    if (id.startsWith(base)) { return true }
  }
  return false
}

function getAsset (id) {
  return assets[id]
}

const METHODS = /* @__PURE__ */ new Set(["HEAD", "GET"]);
const EncodingMap = { gzip: ".gz", br: ".br" };
const _JMwvEV = eventHandler((event) => {
  if (event.method && !METHODS.has(event.method)) {
    return;
  }
  let id = decodePath(
    withLeadingSlash(withoutTrailingSlash(parseURL(event.path).pathname))
  );
  let asset;
  const encodingHeader = String(
    getRequestHeader(event, "accept-encoding") || ""
  );
  const encodings = [
    ...encodingHeader.split(",").map((e) => EncodingMap[e.trim()]).filter(Boolean).sort(),
    ""
  ];
  for (const encoding of encodings) {
    for (const _id of [id + encoding, joinURL(id, "index.html" + encoding)]) {
      const _asset = getAsset(_id);
      if (_asset) {
        asset = _asset;
        id = _id;
        break;
      }
    }
  }
  if (!asset) {
    if (isPublicAssetURL(id)) {
      removeResponseHeader(event, "Cache-Control");
      throw createError({ statusCode: 404 });
    }
    return;
  }
  if (asset.encoding !== void 0) {
    appendResponseHeader(event, "Vary", "Accept-Encoding");
  }
  const ifNotMatch = getRequestHeader(event, "if-none-match") === asset.etag;
  if (ifNotMatch) {
    setResponseStatus(event, 304, "Not Modified");
    return "";
  }
  const ifModifiedSinceH = getRequestHeader(event, "if-modified-since");
  const mtimeDate = new Date(asset.mtime);
  if (ifModifiedSinceH && asset.mtime && new Date(ifModifiedSinceH) >= mtimeDate) {
    setResponseStatus(event, 304, "Not Modified");
    return "";
  }
  if (asset.type && !getResponseHeader(event, "Content-Type")) {
    setResponseHeader(event, "Content-Type", asset.type);
  }
  if (asset.etag && !getResponseHeader(event, "ETag")) {
    setResponseHeader(event, "ETag", asset.etag);
  }
  if (asset.mtime && !getResponseHeader(event, "Last-Modified")) {
    setResponseHeader(event, "Last-Modified", mtimeDate.toUTCString());
  }
  if (asset.encoding && !getResponseHeader(event, "Content-Encoding")) {
    setResponseHeader(event, "Content-Encoding", asset.encoding);
  }
  if (asset.size > 0 && !getResponseHeader(event, "Content-Length")) {
    setResponseHeader(event, "Content-Length", asset.size);
  }
  return readAsset(id);
});

function ok(data, message = "success") {
  return { code: 0, data, message };
}
function fail(message, code = 1) {
  return { code, data: null, message };
}

const DATA_DIR = process.env.MOCK_DATA_DIR || path.resolve(process.cwd(), ".data");
let seeding = null;
function genId(prefix = "id") {
  return prefix + "_" + Number(Math.random().toString().substring(2, 12) + Date.now()).toString(36).slice(0, 10);
}
const pad = (value) => String(value).padStart(2, "0");
function dateOf(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function now() {
  const date = /* @__PURE__ */ new Date();
  return `${dateOf(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
async function file(table) {
  return path.join(DATA_DIR, `${table}.json`);
}
async function readTable(table) {
  await seed();
  try {
    const raw = await readFile(await file(table), "utf8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}
async function writeTable(table, rows) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(await file(table), JSON.stringify(rows), "utf8");
}
async function readObject(table, fallback) {
  await seed();
  try {
    const raw = await readFile(await file(table), "utf8");
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
async function writeObject(table, value) {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(await file(table), JSON.stringify(value), "utf8");
}
async function seed() {
  if (seeding) return seeding;
  const marker = await file("seeded");
  try {
    await readFile(marker, "utf8");
    return;
  } catch {
  }
  seeding = (async () => {
    try {
      const { seedData } = await Promise.resolve().then(function () { return seedData$1; });
      await seedData();
      await mkdir(DATA_DIR, { recursive: true });
      await writeFile(marker, "1", "utf8");
    } finally {
      seeding = null;
    }
  })();
  return seeding;
}

const ACCESS_TTL = Number(process.env.MOCK_ACCESS_TTL) || 900;
function accessTtlSeconds() {
  return ACCESS_TTL;
}
function computePermissions(roleIds, roles) {
  var _a;
  const merged = /* @__PURE__ */ new Set();
  for (const roleId of roleIds) {
    const role = roles.find((role2) => role2.id === roleId);
    (_a = role == null ? void 0 : role.menuCodes) == null ? void 0 : _a.forEach((code) => merged.add(code));
  }
  if (merged.has("*")) return ["*"];
  return Array.from(merged);
}
function signToken(username, jti = "", ttlSeconds = ACCESS_TTL) {
  const expiresAt = Date.now() + ttlSeconds * 1e3;
  return [Buffer.from(username).toString("base64"), String(expiresAt), jti].join(".");
}
function parseTokenClaims(token) {
  try {
    const [rawUsername, rawExpiresAt, jti = ""] = String(token || "").split(".");
    if (!rawUsername || !rawExpiresAt) return null;
    const username = Buffer.from(rawUsername, "base64").toString();
    const expiresAt = Number(rawExpiresAt);
    if (!username || !Number.isFinite(expiresAt)) return null;
    if (Date.now() > expiresAt) return null;
    return { username, expiresAt, jti };
  } catch {
    return null;
  }
}
async function getUserByToken(token) {
  const claims = parseTokenClaims(token);
  if (!claims) return null;
  const users = await readTable("users");
  const roles = await readTable("roles");
  const user = users.find((user2) => user2.username === claims.username);
  if (!user) return null;
  return {
    user,
    userInfo: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds },
    permissions: computePermissions(user.roleIds, roles),
    jti: claims.jti
  };
}

const PUBLIC_PREFIXES = ["/api/auth/", "/api/demo"];
const _sUKwem = defineEventHandler(async (event) => {
  if (process.env.MOCK_ENFORCE_AUTH !== "1") return;
  const path = getRequestURL(event).pathname;
  if (!path.startsWith("/api/")) return;
  if (PUBLIC_PREFIXES.some((prefix) => path === prefix.replace(/\/$/, "") || path.startsWith(prefix))) return;
  const auth = getHeader(event, "authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const found = await getUserByToken(token);
  if (!found) return fail("\u767B\u5F55\u5DF2\u5931\u6548", 1002);
});

const _lazy_OI9Mwi = () => Promise.resolve().then(function () { return exchange_post$1; });
const _lazy_TfXsLD = () => Promise.resolve().then(function () { return login_post$1; });
const _lazy_ZWAkbk = () => Promise.resolve().then(function () { return logout_post$1; });
const _lazy_GrCcSv = () => Promise.resolve().then(function () { return refresh_post$1; });
const _lazy_RbTFIs = () => Promise.resolve().then(function () { return ticket_post$1; });
const _lazy_d3DMnT = () => Promise.resolve().then(function () { return user_get$1; });
const _lazy_CTz9Ha = () => Promise.resolve().then(function () { return _id_$n; });
const _lazy_l7B0o4 = () => Promise.resolve().then(function () { return index$r; });
const _lazy_6BAPbH = () => Promise.resolve().then(function () { return _id_$l; });
const _lazy_ZxUW7m = () => Promise.resolve().then(function () { return index$p; });
const _lazy_Hrhcx6 = () => Promise.resolve().then(function () { return stats_get$1; });
const _lazy_4HFV0R = () => Promise.resolve().then(function () { return trend_get$1; });
const _lazy_roPvgE = () => Promise.resolve().then(function () { return visit_post$1; });
const _lazy_28fs7z = () => Promise.resolve().then(function () { return _id_$j; });
const _lazy_8BYkFH = () => Promise.resolve().then(function () { return index$n; });
const _lazy_RbKmUt = () => Promise.resolve().then(function () { return demo_get$1; });
const _lazy_cPNCHi = () => Promise.resolve().then(function () { return _id_$h; });
const _lazy_iVkOlQ = () => Promise.resolve().then(function () { return index$l; });
const _lazy_zn8E6s = () => Promise.resolve().then(function () { return index$j; });
const _lazy_aPKeIO = () => Promise.resolve().then(function () { return _id_$f; });
const _lazy_7vlQ2i = () => Promise.resolve().then(function () { return delete_post$5; });
const _lazy_eVrTr8 = () => Promise.resolve().then(function () { return detail_get$5; });
const _lazy_hGzsHX = () => Promise.resolve().then(function () { return index_post$5; });
const _lazy_ZOW7wt = () => Promise.resolve().then(function () { return index$h; });
const _lazy_a9Z4l_ = () => Promise.resolve().then(function () { return list_post$5; });
const _lazy_GOlRDs = () => Promise.resolve().then(function () { return update_post$5; });
const _lazy_X7mczP = () => Promise.resolve().then(function () { return _id_$d; });
const _lazy_xkKZdV = () => Promise.resolve().then(function () { return index$f; });
const _lazy_7OrHWC = () => Promise.resolve().then(function () { return _id_$b; });
const _lazy_eA_sG2 = () => Promise.resolve().then(function () { return copy_post$1; });
const _lazy_AEwGHu = () => Promise.resolve().then(function () { return module_post$1; });
const _lazy_64Rbgo = () => Promise.resolve().then(function () { return offline_post$1; });
const _lazy_dwMy0r = () => Promise.resolve().then(function () { return publish_post$1; });
const _lazy_5P3T4_ = () => Promise.resolve().then(function () { return restore_post$1; });
const _lazy_fIe7dK = () => Promise.resolve().then(function () { return rollback_post$1; });
const _lazy_nDOOQR = () => Promise.resolve().then(function () { return template_post$1; });
const _lazy___ip59 = () => Promise.resolve().then(function () { return versions_get$1; });
const _lazy_xzt956 = () => Promise.resolve().then(function () { return index$d; });
const _lazy_KuFSwf = () => Promise.resolve().then(function () { return _id_$9; });
const _lazy_WMPwQd = () => Promise.resolve().then(function () { return delete_post$3; });
const _lazy_lxY7lq = () => Promise.resolve().then(function () { return detail_get$3; });
const _lazy_8KnzIb = () => Promise.resolve().then(function () { return index_post$3; });
const _lazy_jquUW2 = () => Promise.resolve().then(function () { return index$b; });
const _lazy_YCcEbP = () => Promise.resolve().then(function () { return list_post$3; });
const _lazy_x_clsg = () => Promise.resolve().then(function () { return update_post$3; });
const _lazy_riA1ox = () => Promise.resolve().then(function () { return _id_$7; });
const _lazy_s7ibg0 = () => Promise.resolve().then(function () { return index$9; });
const _lazy_KgW5_L = () => Promise.resolve().then(function () { return index$7; });
const _lazy_c8f9Rn = () => Promise.resolve().then(function () { return _id_$5; });
const _lazy_RVrQnN = () => Promise.resolve().then(function () { return createPage_post$1; });
const _lazy_6EMAlx = () => Promise.resolve().then(function () { return index$5; });
const _lazy_kFWh12 = () => Promise.resolve().then(function () { return _id_$3; });
const _lazy_SETuLo = () => Promise.resolve().then(function () { return resetPassword_post$3; });
const _lazy_ZOuTpp = () => Promise.resolve().then(function () { return delete_post$1; });
const _lazy_fndety = () => Promise.resolve().then(function () { return detail_get$1; });
const _lazy_NAOKNx = () => Promise.resolve().then(function () { return index_post$1; });
const _lazy_UNLKa0 = () => Promise.resolve().then(function () { return index$3; });
const _lazy__Kyhra = () => Promise.resolve().then(function () { return list_post$1; });
const _lazy_759Pdp = () => Promise.resolve().then(function () { return resetPassword_post$1; });
const _lazy_ahpHbS = () => Promise.resolve().then(function () { return update_post$1; });
const _lazy_SMfK2q = () => Promise.resolve().then(function () { return _id_$1; });
const _lazy_hc6uD4 = () => Promise.resolve().then(function () { return index$1; });

const handlers = [
  { route: '', handler: _JMwvEV, lazy: false, middleware: true, method: undefined },
  { route: '', handler: _sUKwem, lazy: false, middleware: true, method: undefined },
  { route: '/api/auth/exchange', handler: _lazy_OI9Mwi, lazy: true, middleware: false, method: "post" },
  { route: '/api/auth/login', handler: _lazy_TfXsLD, lazy: true, middleware: false, method: "post" },
  { route: '/api/auth/logout', handler: _lazy_ZWAkbk, lazy: true, middleware: false, method: "post" },
  { route: '/api/auth/refresh', handler: _lazy_GrCcSv, lazy: true, middleware: false, method: "post" },
  { route: '/api/auth/ticket', handler: _lazy_RbTFIs, lazy: true, middleware: false, method: "post" },
  { route: '/api/auth/user', handler: _lazy_d3DMnT, lazy: true, middleware: false, method: "get" },
  { route: '/api/component-configs/:id', handler: _lazy_CTz9Ha, lazy: true, middleware: false, method: undefined },
  { route: '/api/component-configs', handler: _lazy_l7B0o4, lazy: true, middleware: false, method: undefined },
  { route: '/api/components/:id', handler: _lazy_6BAPbH, lazy: true, middleware: false, method: undefined },
  { route: '/api/components', handler: _lazy_ZxUW7m, lazy: true, middleware: false, method: undefined },
  { route: '/api/dashboard/stats', handler: _lazy_Hrhcx6, lazy: true, middleware: false, method: "get" },
  { route: '/api/dashboard/trend', handler: _lazy_4HFV0R, lazy: true, middleware: false, method: "get" },
  { route: '/api/dashboard/visit', handler: _lazy_roPvgE, lazy: true, middleware: false, method: "post" },
  { route: '/api/dataSources/:id', handler: _lazy_28fs7z, lazy: true, middleware: false, method: undefined },
  { route: '/api/dataSources', handler: _lazy_8BYkFH, lazy: true, middleware: false, method: undefined },
  { route: '/api/demo', handler: _lazy_RbKmUt, lazy: true, middleware: false, method: "get" },
  { route: '/api/dicts/:id', handler: _lazy_cPNCHi, lazy: true, middleware: false, method: undefined },
  { route: '/api/dicts', handler: _lazy_iVkOlQ, lazy: true, middleware: false, method: undefined },
  { route: '/api/logs', handler: _lazy_zn8E6s, lazy: true, middleware: false, method: undefined },
  { route: '/api/menus/:id', handler: _lazy_aPKeIO, lazy: true, middleware: false, method: undefined },
  { route: '/api/menus/delete', handler: _lazy_7vlQ2i, lazy: true, middleware: false, method: "post" },
  { route: '/api/menus/detail', handler: _lazy_eVrTr8, lazy: true, middleware: false, method: "get" },
  { route: '/api/menus', handler: _lazy_hGzsHX, lazy: true, middleware: false, method: "post" },
  { route: '/api/menus', handler: _lazy_ZOW7wt, lazy: true, middleware: false, method: undefined },
  { route: '/api/menus/list', handler: _lazy_a9Z4l_, lazy: true, middleware: false, method: "post" },
  { route: '/api/menus/update', handler: _lazy_GOlRDs, lazy: true, middleware: false, method: "post" },
  { route: '/api/modules/:id', handler: _lazy_X7mczP, lazy: true, middleware: false, method: undefined },
  { route: '/api/modules', handler: _lazy_xkKZdV, lazy: true, middleware: false, method: undefined },
  { route: '/api/pages/:id', handler: _lazy_7OrHWC, lazy: true, middleware: false, method: undefined },
  { route: '/api/pages/:id/copy', handler: _lazy_eA_sG2, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/module', handler: _lazy_AEwGHu, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/offline', handler: _lazy_64Rbgo, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/publish', handler: _lazy_dwMy0r, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/restore', handler: _lazy_5P3T4_, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/rollback', handler: _lazy_fIe7dK, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/template', handler: _lazy_nDOOQR, lazy: true, middleware: false, method: "post" },
  { route: '/api/pages/:id/versions', handler: _lazy___ip59, lazy: true, middleware: false, method: "get" },
  { route: '/api/pages', handler: _lazy_xzt956, lazy: true, middleware: false, method: undefined },
  { route: '/api/roles/:id', handler: _lazy_KuFSwf, lazy: true, middleware: false, method: undefined },
  { route: '/api/roles/delete', handler: _lazy_WMPwQd, lazy: true, middleware: false, method: "post" },
  { route: '/api/roles/detail', handler: _lazy_lxY7lq, lazy: true, middleware: false, method: "get" },
  { route: '/api/roles', handler: _lazy_8KnzIb, lazy: true, middleware: false, method: "post" },
  { route: '/api/roles', handler: _lazy_jquUW2, lazy: true, middleware: false, method: undefined },
  { route: '/api/roles/list', handler: _lazy_YCcEbP, lazy: true, middleware: false, method: "post" },
  { route: '/api/roles/update', handler: _lazy_x_clsg, lazy: true, middleware: false, method: "post" },
  { route: '/api/styleSets/:id', handler: _lazy_riA1ox, lazy: true, middleware: false, method: undefined },
  { route: '/api/styleSets', handler: _lazy_s7ibg0, lazy: true, middleware: false, method: undefined },
  { route: '/api/system', handler: _lazy_KgW5_L, lazy: true, middleware: false, method: undefined },
  { route: '/api/templates/:id', handler: _lazy_c8f9Rn, lazy: true, middleware: false, method: undefined },
  { route: '/api/templates/:id/create-page', handler: _lazy_RVrQnN, lazy: true, middleware: false, method: "post" },
  { route: '/api/templates', handler: _lazy_6EMAlx, lazy: true, middleware: false, method: undefined },
  { route: '/api/users/:id', handler: _lazy_kFWh12, lazy: true, middleware: false, method: undefined },
  { route: '/api/users/:id/reset-password', handler: _lazy_SETuLo, lazy: true, middleware: false, method: "post" },
  { route: '/api/users/delete', handler: _lazy_ZOuTpp, lazy: true, middleware: false, method: "post" },
  { route: '/api/users/detail', handler: _lazy_fndety, lazy: true, middleware: false, method: "get" },
  { route: '/api/users', handler: _lazy_NAOKNx, lazy: true, middleware: false, method: "post" },
  { route: '/api/users', handler: _lazy_UNLKa0, lazy: true, middleware: false, method: undefined },
  { route: '/api/users/list', handler: _lazy__Kyhra, lazy: true, middleware: false, method: "post" },
  { route: '/api/users/reset-password', handler: _lazy_759Pdp, lazy: true, middleware: false, method: "post" },
  { route: '/api/users/update', handler: _lazy_ahpHbS, lazy: true, middleware: false, method: "post" },
  { route: '/api/variables/:id', handler: _lazy_SMfK2q, lazy: true, middleware: false, method: undefined },
  { route: '/api/variables', handler: _lazy_hc6uD4, lazy: true, middleware: false, method: undefined }
];

function createNitroApp() {
  const config = useRuntimeConfig();
  const hooks = createHooks();
  const captureError = (error, context = {}) => {
    const promise = hooks.callHookParallel("error", error, context).catch((error_) => {
      console.error("Error while capturing another error", error_);
    });
    if (context.event && isEvent(context.event)) {
      const errors = context.event.context.nitro?.errors;
      if (errors) {
        errors.push({ error, context });
      }
      if (context.event.waitUntil) {
        context.event.waitUntil(promise);
      }
    }
  };
  const h3App = createApp({
    debug: destr(true),
    onError: (error, event) => {
      captureError(error, { event, tags: ["request"] });
      return errorHandler(error, event);
    },
    onRequest: async (event) => {
      event.context.nitro = event.context.nitro || { errors: [] };
      const fetchContext = event.node.req?.__unenv__;
      if (fetchContext?._platform) {
        event.context = {
          _platform: fetchContext?._platform,
          // #3335
          ...fetchContext._platform,
          ...event.context
        };
      }
      if (!event.context.waitUntil && fetchContext?.waitUntil) {
        event.context.waitUntil = fetchContext.waitUntil;
      }
      event.fetch = (req, init) => fetchWithEvent(event, req, init, { fetch: localFetch });
      event.$fetch = (req, init) => fetchWithEvent(event, req, init, {
        fetch: $fetch
      });
      event.waitUntil = (promise) => {
        if (!event.context.nitro._waitUntilPromises) {
          event.context.nitro._waitUntilPromises = [];
        }
        event.context.nitro._waitUntilPromises.push(promise);
        if (event.context.waitUntil) {
          event.context.waitUntil(promise);
        }
      };
      event.captureError = (error, context) => {
        captureError(error, { event, ...context });
      };
      await nitroApp$1.hooks.callHook("request", event).catch((error) => {
        captureError(error, { event, tags: ["request"] });
      });
    },
    onBeforeResponse: async (event, response) => {
      await nitroApp$1.hooks.callHook("beforeResponse", event, response).catch((error) => {
        captureError(error, { event, tags: ["request", "response"] });
      });
    },
    onAfterResponse: async (event, response) => {
      await nitroApp$1.hooks.callHook("afterResponse", event, response).catch((error) => {
        captureError(error, { event, tags: ["request", "response"] });
      });
    }
  });
  const router = createRouter$1({
    preemptive: true
  });
  const nodeHandler = toNodeListener(h3App);
  const localCall = (aRequest) => callNodeRequestHandler(
    nodeHandler,
    aRequest
  );
  const localFetch = (input, init) => {
    if (!input.toString().startsWith("/")) {
      return globalThis.fetch(input, init);
    }
    return fetchNodeRequestHandler(
      nodeHandler,
      input,
      init
    ).then((response) => normalizeFetchResponse(response));
  };
  const $fetch = createFetch({
    fetch: localFetch,
    Headers: Headers$1,
    defaults: { baseURL: config.app.baseURL }
  });
  globalThis.$fetch = $fetch;
  h3App.use(createRouteRulesHandler({ localFetch }));
  for (const h of handlers) {
    let handler = h.lazy ? lazyEventHandler(h.handler) : h.handler;
    if (h.middleware || !h.route) {
      const middlewareBase = (config.app.baseURL + (h.route || "/")).replace(
        /\/+/g,
        "/"
      );
      h3App.use(middlewareBase, handler);
    } else {
      const routeRules = getRouteRulesForPath(
        h.route.replace(/:\w+|\*\*/g, "_")
      );
      if (routeRules.cache) {
        handler = cachedEventHandler(handler, {
          group: "nitro/routes",
          ...routeRules.cache
        });
      }
      router.use(h.route, handler, h.method);
    }
  }
  h3App.use(config.app.baseURL, router.handler);
  const app = {
    hooks,
    h3App,
    router,
    localCall,
    localFetch,
    captureError
  };
  return app;
}
function runNitroPlugins(nitroApp2) {
  for (const plugin of plugins) {
    try {
      plugin(nitroApp2);
    } catch (error) {
      nitroApp2.captureError(error, { tags: ["plugin"] });
      throw error;
    }
  }
}
const nitroApp$1 = createNitroApp();
function useNitroApp() {
  return nitroApp$1;
}
runNitroPlugins(nitroApp$1);

const scheduledTasks = false;

const tasks = {
  
};

const __runningTasks__ = {};
async function runTask(name, {
  payload = {},
  context = {}
} = {}) {
  if (__runningTasks__[name]) {
    return __runningTasks__[name];
  }
  if (!(name in tasks)) {
    throw createError({
      message: `Task \`${name}\` is not available!`,
      statusCode: 404
    });
  }
  if (!tasks[name].resolve) {
    throw createError({
      message: `Task \`${name}\` is not implemented!`,
      statusCode: 501
    });
  }
  const handler = await tasks[name].resolve();
  const taskEvent = { name, payload, context };
  __runningTasks__[name] = handler.run(taskEvent);
  try {
    const res = await __runningTasks__[name];
    return res;
  } finally {
    delete __runningTasks__[name];
  }
}

if (!globalThis.crypto) {
  globalThis.crypto = nodeCrypto.webcrypto;
}
const { NITRO_NO_UNIX_SOCKET, NITRO_DEV_WORKER_ID } = process.env;
trapUnhandledNodeErrors();
parentPort?.on("message", (msg) => {
  if (msg && msg.event === "shutdown") {
    shutdown();
  }
});
const nitroApp = useNitroApp();
const server = new Server(toNodeListener(nitroApp.h3App));
let listener;
listen().catch(() => listen(
  true
  /* use random port */
)).catch((error) => {
  console.error("Dev worker failed to listen:", error);
  return shutdown();
});
nitroApp.router.get(
  "/_nitro/tasks",
  defineEventHandler(async (event) => {
    const _tasks = await Promise.all(
      Object.entries(tasks).map(async ([name, task]) => {
        const _task = await task.resolve?.();
        return [name, { description: _task?.meta?.description }];
      })
    );
    return {
      tasks: Object.fromEntries(_tasks),
      scheduledTasks
    };
  })
);
nitroApp.router.use(
  "/_nitro/tasks/:name",
  defineEventHandler(async (event) => {
    const name = getRouterParam(event, "name");
    const payload = {
      ...getQuery$1(event),
      ...await readBody(event).then((r) => r?.payload).catch(() => ({}))
    };
    return await runTask(name, { payload });
  })
);
function listen(useRandomPort = Boolean(
  NITRO_NO_UNIX_SOCKET || process.versions.webcontainer || "Bun" in globalThis && process.platform === "win32"
)) {
  return new Promise((resolve, reject) => {
    try {
      listener = server.listen(useRandomPort ? 0 : getSocketAddress(), () => {
        const address = server.address();
        parentPort?.postMessage({
          event: "listen",
          address: typeof address === "string" ? { socketPath: address } : { host: "localhost", port: address?.port }
        });
        resolve();
      });
    } catch (error) {
      reject(error);
    }
  });
}
function getSocketAddress() {
  const socketName = `nitro-worker-${process.pid}-${threadId}-${NITRO_DEV_WORKER_ID}-${Math.round(Math.random() * 1e4)}.sock`;
  if (process.platform === "win32") {
    return join(String.raw`\\.\pipe`, socketName);
  }
  if (process.platform === "linux") {
    const nodeMajor = Number.parseInt(process.versions.node.split(".")[0], 10);
    if (nodeMajor >= 20) {
      return `\0${socketName}`;
    }
  }
  return join(tmpdir(), socketName);
}
async function shutdown() {
  server.closeAllConnections?.();
  await Promise.all([
    new Promise((resolve) => listener?.close(resolve)),
    nitroApp.hooks.callHook("close").catch(console.error)
  ]);
  parentPort?.postMessage({ event: "exit" });
}

const pageData = {
  pageId: "mlt_stats_001",
  pageName: "\u73B0\u8D27\u4EA4\u6613",
  moduleId: "mod_shanxi",
  preview_img: "",
  config: {
    props: {
      theme: "#0051fc",
      apiPrefix: "",
      env: "",
      timeout: void 0
    },
    style: {
      // color: '#1f2937',
      // padding: '16px',
    },
    scopeCss: "",
    scopeStyle: {
      // color: '#1f2937',
      // padding: '16px',
    },
    events: [],
    api: {
      sourceType: "json",
      id: "",
      source: {},
      sourceField: ""
    }
  },
  events: [],
  apis: {
    userList: {
      id: "userList",
      name: "\u7528\u6237\u5217\u8868",
      sourceType: "static",
      autoLoad: true,
      data: [
        { id: 1, name: "\u5F20\u4E09", age: 28, city: "\u5317\u4EAC" },
        { id: 2, name: "\u674E\u56DB", age: 32, city: "\u4E0A\u6D77" },
        { id: 3, name: "\u738B\u4E94", age: 25, city: "\u6DF1\u5733" }
      ]
    },
    salesChart: {
      id: "salesChart",
      name: "\u9500\u552E\u7EDF\u8BA1\uFF08\u9759\u6001\u6F14\u793A\uFF09",
      sourceType: "static",
      autoLoad: true,
      data: {
        list: [
          { month: "1\u6708", sales: 120, growth: 12, deviation: 3.2, accuracy: 92 },
          { month: "2\u6708", sales: 200, growth: 18, deviation: -2.1, accuracy: 88 },
          { month: "3\u6708", sales: 150, growth: 15, deviation: 4.5, accuracy: 85 },
          { month: "4\u6708", sales: 80, growth: 9, deviation: -1.8, accuracy: 90 },
          { month: "5\u6708", sales: 70, growth: 7, deviation: 2.7, accuracy: 93 },
          { month: "6\u6708", sales: 180, growth: 17, deviation: -3.4, accuracy: 86 },
          { month: "7\u6708", sales: 220, growth: 21, deviation: 1.9, accuracy: 91 },
          { month: "8\u6708", sales: 140, growth: 14, deviation: -2.6, accuracy: 89 }
        ],
        seriesConfig: {
          growth: { visible: false }
        }
      }
    }
  },
  variables: [{ name: "keyword", defaultValue: "", type: "string", remark: "\u67E5\u8BE2\u5173\u952E\u5B57" }],
  elements: [
    {
      type: "Tabs",
      name: "\u6807\u7B7E\u9875",
      id: "Tabs_b99h67oviu",
      config: {
        props: {
          type: "",
          tabPosition: "top",
          defaultActiveKey: "active1",
          closable: false,
          addable: false,
          stretch: false,
          items: []
        },
        scopeStyle: {}
      },
      methods: [],
      api: {},
      elements: [
        {
          id: "Tab_eo1xbjh0t4",
          parentId: "Tabs_b99h67oviu",
          type: "Tab",
          name: "\u5B50\u6807\u7B7E",
          elements: [
            {
              id: "TabPanelPage_3t1qzpazm3",
              parentId: "Tab_eo1xbjh0t4",
              type: "TabPanelPage",
              name: "TabPanelPage\u5BB9\u5668",
              elements: [
                {
                  id: "Card_a5n1er90d0",
                  parentId: "TabPanelPage_3t1qzpazm3",
                  type: "CardPro",
                  name: "Card\u5BB9\u5668",
                  elements: [
                    {
                      id: "ChartPro_1ei4jeit05",
                      parentId: "Card_a5n1er90d0",
                      type: "ChartPro",
                      name: "\u4E1A\u52A1\u56FE\u8868",
                      elements: []
                    }
                  ],
                  slots: [
                    {
                      name: "header",
                      elements: [
                        {
                          id: "Title_ea72h29j70",
                          parentId: "Card_a5n1er90d0",
                          type: "Title",
                          name: "\u6807\u9898",
                          elements: []
                        }
                      ]
                    }
                  ]
                },
                {
                  id: "Card_5ncjub0cla",
                  parentId: "TabPanelPage_3t1qzpazm3",
                  type: "CardPro",
                  name: "Card\u5BB9\u5668",
                  elements: [
                    {
                      id: "TablePro_5ajf6pw5th",
                      parentId: "Card_5ncjub0cla",
                      type: "TablePro",
                      name: "\u4E1A\u52A1\u8868\u683C",
                      elements: []
                    }
                  ],
                  slots: [
                    {
                      name: "header",
                      elements: [
                        {
                          id: "Title_azzwlsnkdw",
                          parentId: "Card_5ncjub0cla",
                          type: "Title",
                          name: "\u6807\u9898",
                          elements: []
                        }
                      ]
                    }
                  ]
                }
              ],
              slots: [
                {
                  name: "header",
                  elements: [
                    {
                      id: "SearchForm_bn8hvmoook",
                      parentId: "TabPanelPage_3t1qzpazm3",
                      type: "SearchForm",
                      name: "\u641C\u7D22\u8868\u5355",
                      elements: [
                        {
                          id: "Input_a70k4eokqg",
                          parentId: "SearchForm_bn8hvmoook",
                          type: "Input",
                          name: "\u6587\u672C\u6846",
                          elements: []
                        },
                        {
                          id: "Select_d5kohbfczm",
                          parentId: "SearchForm_bn8hvmoook",
                          type: "Select",
                          name: "\u4E0B\u62C9\u6846",
                          elements: []
                        }
                      ]
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    }
  ],
  elementsMap: {
    Tabs_b99h67oviu: {
      type: "Tabs",
      name: "\u6807\u7B7E\u9875",
      id: "Tabs_b99h67oviu",
      config: {
        props: {
          type: "",
          tabPosition: "top",
          defaultActiveKey: "active1",
          closable: false,
          addable: false,
          stretch: false,
          items: [
            {
              id: "Tab_eo1xbjh0t4",
              name: "active1",
              label: "\u51C6\u786E\u7387\u5206\u6790"
            }
          ]
        },
        scopeStyle: {
          padding: "0px 0px 0px 0px",
          margin: "0px 0px 0px 0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Tabs_b99h67oviu {\n\n}",
        style: {
          padding: "0px 0px 0px 0px",
          margin: "0px 0px 0px 0px"
        }
      },
      methods: [],
      api: {},
      elements: [
        {
          type: "Tab",
          name: "\u5B50\u6807\u7B7E",
          parentId: "Tabs_b99h67oviu",
          id: "Tab_eo1xbjh0t4",
          config: {
            props: {
              label: "\u51C6\u786E\u7387\u5206\u6790",
              name: "active1",
              disabled: false,
              closable: false,
              lazy: false
            },
            scopeStyle: {}
          },
          methods: [],
          api: {},
          elements: [
            {
              type: "TabPanelPage",
              name: "TabPanelPage\u5BB9\u5668",
              parentId: "Tab_eo1xbjh0t4",
              id: "TabPanelPage_3t1qzpazm3",
              config: {
                props: {
                  title: "\u6807\u7B7E\u9875\u9762\u677F",
                  showHeader: true,
                  autoContentHeight: true,
                  showSlotHeader: true
                },
                style: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                events: [],
                api: {},
                source: "",
                scopeStyle: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TabPanelPage_3t1qzpazm3 {\n\n}"
              },
              events: [],
              methods: [],
              api: {},
              elements: [
                {
                  type: "CardPro",
                  name: "Card\u5BB9\u5668",
                  parentId: "TabPanelPage_3t1qzpazm3",
                  id: "Card_a5n1er90d0",
                  config: {
                    props: {
                      title: "\u5361\u7247\u6807\u9898",
                      showHeader: true,
                      glassCard: false,
                      padding: "20px",
                      borderRadius: "10px",
                      borderWidth: "1px",
                      showHeaderSplitLine: true,
                      allowCollapse: true,
                      maxContentHeight: "1000px",
                      showSlotHeader: true,
                      showSlotFooter: false
                    },
                    style: {
                      padding: "0px 20px 20px 20px",
                      backgroundColor: "var(--background-color)",
                      margin: "0px 0px 0px 0px"
                    },
                    events: [],
                    api: {},
                    source: "",
                    scopeStyle: {
                      padding: "0px 20px 20px 20px",
                      backgroundColor: "var(--background-color)",
                      margin: "0px 0px 0px 0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_a5n1er90d0 {\n\n}"
                  },
                  events: [],
                  methods: [],
                  api: {},
                  elements: [
                    {
                      type: "ChartPro",
                      name: "\u4E1A\u52A1\u56FE\u8868",
                      parentId: "Card_a5n1er90d0",
                      id: "ChartPro_1ei4jeit05",
                      config: {
                        props: {
                          height: "800px",
                          showZoom: true,
                          showTooltip: true,
                          showMark: false,
                          xAxis: "1\u6708, 2\u6708, 3\u6708, 4\u6708, 5\u6708",
                          grids: [
                            {
                              title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B",
                              unit: ["\u4E07\u5143", "%"],
                              series: [
                                {
                                  name: "\u9500\u552E\u989D",
                                  type: "line",
                                  data: [120, 200, 150, 80, 70],
                                  yAxis: "left",
                                  stack: ""
                                },
                                {
                                  name: "\u589E\u957F\u7387",
                                  type: "line",
                                  data: [12, 18, 15, 9, 7],
                                  yAxis: "right",
                                  stack: ""
                                }
                              ]
                            },
                            {
                              title: "\u504F\u5DEE",
                              unit: ["\u504F\u5DEE\uFF08MW\uFF09", ""],
                              series: [
                                {
                                  name: "\u7CFB\u52171",
                                  type: "bar",
                                  data: [],
                                  yAxis: "left",
                                  stack: ""
                                }
                              ]
                            },
                            {
                              title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B\u51C6\u786E\u7387\u5206\u6790",
                              unit: ["", ""],
                              series: [
                                {
                                  name: "\u7CFB\u52171",
                                  type: "bar",
                                  data: [],
                                  yAxis: "left",
                                  stack: ""
                                }
                              ]
                            }
                          ]
                        },
                        style: {
                          padding: "20px",
                          backgroundColor: "var(--background-color)",
                          borderRadius: "4px",
                          margin: "0px 0px 0px 0px"
                        },
                        scopeStyle: {
                          padding: "20px",
                          backgroundColor: "var(--background-color)",
                          borderRadius: "4px",
                          margin: "0px 0px 0px 0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.ChartPro_1ei4jeit05 {\n\n}"
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "default"
                    }
                  ],
                  targetSlot: "default",
                  slots: [
                    {
                      name: "header",
                      elements: [
                        {
                          type: "Title",
                          name: "\u6807\u9898",
                          parentId: "Card_a5n1er90d0",
                          id: "Title_ea72h29j70",
                          config: {
                            props: {
                              text: "\u51FA\u529B\u5206\u6790",
                              level: 3
                            },
                            style: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeStyle: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_ea72h29j70 {\n\n}"
                          },
                          methods: [],
                          api: {},
                          elements: [],
                          targetSlot: "header"
                        }
                      ]
                    }
                  ]
                },
                {
                  type: "CardPro",
                  name: "Card\u5BB9\u5668",
                  parentId: "TabPanelPage_3t1qzpazm3",
                  id: "Card_5ncjub0cla",
                  config: {
                    props: {
                      title: "\u5361\u7247\u6807\u9898",
                      showHeader: true,
                      glassCard: false,
                      padding: "20px",
                      borderRadius: "10px",
                      borderWidth: "1px",
                      showHeaderSplitLine: false,
                      allowCollapse: false,
                      maxContentHeight: "1000px",
                      showSlotHeader: true,
                      showSlotFooter: false
                    },
                    style: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      margin: "12px 0px 0px 0px"
                    },
                    events: [],
                    api: {},
                    source: "",
                    scopeStyle: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      margin: "12px 0px 0px 0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_5ncjub0cla {\n\n}"
                  },
                  events: [],
                  methods: [],
                  api: {},
                  elements: [
                    {
                      type: "TablePro",
                      name: "\u4E1A\u52A1\u8868\u683C",
                      parentId: "Card_5ncjub0cla",
                      id: "TablePro_5ajf6pw5th",
                      config: {
                        props: {
                          border: true,
                          stripe: true,
                          showHeader: true,
                          size: "medium",
                          loading: false,
                          emptyText: "\u6682\u65E0\u6570\u636E",
                          rowKey: "id",
                          columns: [
                            {
                              field: "id",
                              title: "ID",
                              width: 80,
                              align: "center",
                              visible: true,
                              sortable: false
                            }
                          ],
                          showSlotHeader: false,
                          showSlotFooter: false,
                          showPagination: false,
                          pageSize: 10,
                          pagerAlign: "right"
                        },
                        scopeStyle: {
                          padding: "0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TablePro_5ajf6pw5th {\n\n}",
                        style: {
                          padding: "0px"
                        }
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "default"
                    }
                  ],
                  targetSlot: "default",
                  slots: [
                    {
                      name: "header",
                      elements: [
                        {
                          type: "Title",
                          name: "\u6807\u9898",
                          parentId: "Card_5ncjub0cla",
                          id: "Title_azzwlsnkdw",
                          config: {
                            props: {
                              text: "\u8BE6\u7EC6\u6570\u636E",
                              level: 3
                            },
                            style: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeStyle: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_azzwlsnkdw {\n\n}"
                          },
                          methods: [],
                          api: {},
                          elements: [],
                          targetSlot: "header"
                        },
                        {
                          type: "Div",
                          name: "Div\u5BB9\u5668",
                          parentId: "Card_5ncjub0cla",
                          id: "Div_dhjp4yz39l",
                          config: {
                            props: {},
                            style: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px",
                              display: "block"
                            },
                            events: [],
                            api: {},
                            source: "",
                            scopeStyle: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px",
                              display: "block"
                            },
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Div_dhjp4yz39l {\n\n}"
                          },
                          events: [],
                          methods: [],
                          api: {},
                          elements: [
                            {
                              type: "Button",
                              name: "\u6309\u94AE",
                              parentId: "Div_dhjp4yz39l",
                              id: "Button_e8hchk9o71",
                              config: {
                                props: {
                                  label: "\u6309\u94AE",
                                  type: "",
                                  size: "",
                                  nativeType: "button",
                                  plain: false,
                                  text: false,
                                  link: false,
                                  round: false,
                                  circle: false,
                                  disabled: false,
                                  loading: false
                                },
                                style: {
                                  backgroundColor: "var(--background-color)",
                                  padding: "0px"
                                },
                                scopeStyle: {
                                  backgroundColor: "var(--background-color)",
                                  padding: "0px"
                                },
                                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Button_e8hchk9o71 {\n\n}"
                              },
                              events: [
                                {
                                  value: "onClick",
                                  name: "\u70B9\u51FB\u4E8B\u4EF6"
                                }
                              ],
                              methods: [],
                              api: {},
                              elements: [],
                              targetSlot: "default"
                            }
                          ],
                          targetSlot: "header"
                        }
                      ]
                    }
                  ]
                }
              ],
              targetSlot: "default",
              slots: [
                {
                  name: "header",
                  elements: [
                    {
                      type: "SearchForm",
                      name: "\u641C\u7D22\u8868\u5355",
                      parentId: "TabPanelPage_3t1qzpazm3",
                      id: "SearchForm_bn8hvmoook",
                      config: {
                        props: {
                          searchText: "\u67E5\u8BE2",
                          resetText: "\u91CD\u7F6E",
                          size: "",
                          labelPosition: "right",
                          inline: true
                        },
                        style: {
                          padding: "20px",
                          backgroundColor: "var(--background-color)",
                          borderRadius: "4px",
                          margin: "0px 0px 0px 0px"
                        },
                        scopeStyle: {
                          padding: "20px",
                          backgroundColor: "var(--background-color)",
                          borderRadius: "4px",
                          margin: "0px 0px 0px 0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.SearchForm_bn8hvmoook {\n\n}"
                      },
                      events: [
                        {
                          value: "onSearch",
                          name: "\u67E5\u8BE2\u4E8B\u4EF6"
                        },
                        {
                          value: "onReset",
                          name: "\u91CD\u7F6E\u4E8B\u4EF6"
                        }
                      ],
                      methods: [],
                      api: {},
                      elements: [
                        {
                          type: "Input",
                          name: "\u6587\u672C\u6846",
                          parentId: "SearchForm_bn8hvmoook",
                          id: "Input_a70k4eokqg",
                          config: {
                            props: {
                              formItem: {
                                label: "\u8F93\u5165\u6846",
                                name: "Input_4evwie"
                              },
                              formWrap: {
                                placeholder: "\u8BF7\u8F93\u5165",
                                clearable: false,
                                showPassword: false,
                                readonly: false,
                                disabled: false,
                                showWordLimit: false,
                                size: ""
                              }
                            },
                            scopeStyle: {},
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Input_a70k4eokqg {\n\n}",
                            style: {}
                          },
                          methods: [],
                          api: {},
                          elements: [],
                          targetSlot: "default"
                        },
                        {
                          type: "Select",
                          name: "\u4E0B\u62C9\u6846",
                          parentId: "SearchForm_bn8hvmoook",
                          id: "Select_d5kohbfczm",
                          config: {
                            props: {
                              formItem: {
                                label: "\u4E0B\u62C9\u6846",
                                name: "Select_4irsjq"
                              },
                              formWrap: {
                                placeholder: "\u8BF7\u9009\u62E9",
                                clearable: true,
                                filterable: false,
                                multiple: false,
                                disabled: false,
                                size: ""
                              }
                            },
                            style: {
                              width: "220px",
                              padding: "0px"
                            },
                            scopeStyle: {
                              width: "220px",
                              padding: "0px"
                            },
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Select_d5kohbfczm {\n\n}"
                          },
                          methods: [],
                          api: {},
                          elements: [],
                          targetSlot: "default"
                        }
                      ],
                      targetSlot: "header"
                    }
                  ]
                }
              ]
            }
          ]
        }
      ]
    },
    Tab_eo1xbjh0t4: {
      type: "Tab",
      name: "\u5B50\u6807\u7B7E",
      parentId: "Tabs_b99h67oviu",
      id: "Tab_eo1xbjh0t4",
      config: {
        props: {
          label: "\u51C6\u786E\u7387\u5206\u6790",
          name: "active1",
          disabled: false,
          closable: false,
          lazy: false
        },
        scopeStyle: {}
      },
      methods: [],
      api: {},
      elements: [
        {
          type: "TabPanelPage",
          name: "TabPanelPage\u5BB9\u5668",
          parentId: "Tab_eo1xbjh0t4",
          id: "TabPanelPage_3t1qzpazm3",
          config: {
            props: {
              title: "\u6807\u7B7E\u9875\u9762\u677F",
              showHeader: true,
              autoContentHeight: true,
              showSlotHeader: true
            },
            style: {
              backgroundColor: "var(--background-color)",
              padding: "0px"
            },
            events: [],
            api: {},
            source: "",
            scopeStyle: {
              backgroundColor: "var(--background-color)",
              padding: "0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TabPanelPage_3t1qzpazm3 {\n\n}"
          },
          events: [],
          methods: [],
          api: {},
          elements: [
            {
              type: "CardPro",
              name: "Card\u5BB9\u5668",
              parentId: "TabPanelPage_3t1qzpazm3",
              id: "Card_a5n1er90d0",
              config: {
                props: {
                  title: "\u5361\u7247\u6807\u9898",
                  showHeader: true,
                  glassCard: false,
                  padding: "20px",
                  borderRadius: "10px",
                  borderWidth: "1px",
                  showHeaderSplitLine: true,
                  allowCollapse: true,
                  maxContentHeight: "1000px",
                  showSlotHeader: true,
                  showSlotFooter: false
                },
                style: {
                  padding: "0px 20px 20px 20px",
                  backgroundColor: "var(--background-color)",
                  margin: "0px 0px 0px 0px"
                },
                events: [],
                api: {},
                source: "",
                scopeStyle: {
                  padding: "0px 20px 20px 20px",
                  backgroundColor: "var(--background-color)",
                  margin: "0px 0px 0px 0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_a5n1er90d0 {\n\n}"
              },
              events: [],
              methods: [],
              api: {},
              elements: [
                {
                  type: "ChartPro",
                  name: "\u4E1A\u52A1\u56FE\u8868",
                  parentId: "Card_a5n1er90d0",
                  id: "ChartPro_1ei4jeit05",
                  config: {
                    props: {
                      height: "800px",
                      showZoom: true,
                      showTooltip: true,
                      showMark: false,
                      xAxis: "1\u6708, 2\u6708, 3\u6708, 4\u6708, 5\u6708",
                      grids: [
                        {
                          title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B",
                          unit: ["\u4E07\u5143", "%"],
                          series: [
                            {
                              name: "\u9500\u552E\u989D",
                              type: "line",
                              data: [120, 200, 150, 80, 70],
                              yAxis: "left",
                              stack: ""
                            },
                            {
                              name: "\u589E\u957F\u7387",
                              type: "line",
                              data: [12, 18, 15, 9, 7],
                              yAxis: "right",
                              stack: ""
                            }
                          ]
                        },
                        {
                          title: "\u504F\u5DEE",
                          unit: ["\u504F\u5DEE\uFF08MW\uFF09", ""],
                          series: [
                            {
                              name: "\u7CFB\u52171",
                              type: "bar",
                              data: [],
                              yAxis: "left",
                              stack: ""
                            }
                          ]
                        },
                        {
                          title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B\u51C6\u786E\u7387\u5206\u6790",
                          unit: ["", ""],
                          series: [
                            {
                              name: "\u7CFB\u52171",
                              type: "bar",
                              data: [],
                              yAxis: "left",
                              stack: ""
                            }
                          ]
                        }
                      ]
                    },
                    style: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      borderRadius: "4px",
                      margin: "0px 0px 0px 0px"
                    },
                    scopeStyle: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      borderRadius: "4px",
                      margin: "0px 0px 0px 0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.ChartPro_1ei4jeit05 {\n\n}"
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "default"
                }
              ],
              targetSlot: "default",
              slots: [
                {
                  name: "header",
                  elements: [
                    {
                      type: "Title",
                      name: "\u6807\u9898",
                      parentId: "Card_a5n1er90d0",
                      id: "Title_ea72h29j70",
                      config: {
                        props: {
                          text: "\u51FA\u529B\u5206\u6790",
                          level: 3
                        },
                        style: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeStyle: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_ea72h29j70 {\n\n}"
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "header"
                    }
                  ]
                }
              ]
            },
            {
              type: "CardPro",
              name: "Card\u5BB9\u5668",
              parentId: "TabPanelPage_3t1qzpazm3",
              id: "Card_5ncjub0cla",
              config: {
                props: {
                  title: "\u5361\u7247\u6807\u9898",
                  showHeader: true,
                  glassCard: false,
                  padding: "20px",
                  borderRadius: "10px",
                  borderWidth: "1px",
                  showHeaderSplitLine: false,
                  allowCollapse: false,
                  maxContentHeight: "1000px",
                  showSlotHeader: true,
                  showSlotFooter: false
                },
                style: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  margin: "12px 0px 0px 0px"
                },
                events: [],
                api: {},
                source: "",
                scopeStyle: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  margin: "12px 0px 0px 0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_5ncjub0cla {\n\n}"
              },
              events: [],
              methods: [],
              api: {},
              elements: [
                {
                  type: "TablePro",
                  name: "\u4E1A\u52A1\u8868\u683C",
                  parentId: "Card_5ncjub0cla",
                  id: "TablePro_5ajf6pw5th",
                  config: {
                    props: {
                      border: true,
                      stripe: true,
                      showHeader: true,
                      size: "medium",
                      loading: false,
                      emptyText: "\u6682\u65E0\u6570\u636E",
                      rowKey: "id",
                      columns: [
                        {
                          field: "id",
                          title: "ID",
                          width: 80,
                          align: "center",
                          visible: true,
                          sortable: false
                        }
                      ],
                      showSlotHeader: false,
                      showSlotFooter: false,
                      showPagination: false,
                      pageSize: 10,
                      pagerAlign: "right"
                    },
                    scopeStyle: {
                      padding: "0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TablePro_5ajf6pw5th {\n\n}",
                    style: {
                      padding: "0px"
                    }
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "default"
                }
              ],
              targetSlot: "default",
              slots: [
                {
                  name: "header",
                  elements: [
                    {
                      type: "Title",
                      name: "\u6807\u9898",
                      parentId: "Card_5ncjub0cla",
                      id: "Title_azzwlsnkdw",
                      config: {
                        props: {
                          text: "\u8BE6\u7EC6\u6570\u636E",
                          level: 3
                        },
                        style: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeStyle: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_azzwlsnkdw {\n\n}"
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "header"
                    },
                    {
                      type: "Div",
                      name: "Div\u5BB9\u5668",
                      parentId: "Card_5ncjub0cla",
                      id: "Div_dhjp4yz39l",
                      config: {
                        props: {},
                        style: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px",
                          display: "block"
                        },
                        events: [],
                        api: {},
                        source: "",
                        scopeStyle: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px",
                          display: "block"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Div_dhjp4yz39l {\n\n}"
                      },
                      events: [],
                      methods: [],
                      api: {},
                      elements: [
                        {
                          type: "Button",
                          name: "\u6309\u94AE",
                          parentId: "Div_dhjp4yz39l",
                          id: "Button_e8hchk9o71",
                          config: {
                            props: {
                              label: "\u6309\u94AE",
                              type: "",
                              size: "",
                              nativeType: "button",
                              plain: false,
                              text: false,
                              link: false,
                              round: false,
                              circle: false,
                              disabled: false,
                              loading: false
                            },
                            style: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeStyle: {
                              backgroundColor: "var(--background-color)",
                              padding: "0px"
                            },
                            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Button_e8hchk9o71 {\n\n}"
                          },
                          events: [
                            {
                              value: "onClick",
                              name: "\u70B9\u51FB\u4E8B\u4EF6"
                            }
                          ],
                          methods: [],
                          api: {},
                          elements: [],
                          targetSlot: "default"
                        }
                      ],
                      targetSlot: "header"
                    }
                  ]
                }
              ]
            }
          ],
          targetSlot: "default",
          slots: [
            {
              name: "header",
              elements: [
                {
                  type: "SearchForm",
                  name: "\u641C\u7D22\u8868\u5355",
                  parentId: "TabPanelPage_3t1qzpazm3",
                  id: "SearchForm_bn8hvmoook",
                  config: {
                    props: {
                      searchText: "\u67E5\u8BE2",
                      resetText: "\u91CD\u7F6E",
                      size: "",
                      labelPosition: "right",
                      inline: true
                    },
                    style: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      borderRadius: "4px",
                      margin: "0px 0px 0px 0px"
                    },
                    scopeStyle: {
                      padding: "20px",
                      backgroundColor: "var(--background-color)",
                      borderRadius: "4px",
                      margin: "0px 0px 0px 0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.SearchForm_bn8hvmoook {\n\n}"
                  },
                  events: [
                    {
                      value: "onSearch",
                      name: "\u67E5\u8BE2\u4E8B\u4EF6"
                    },
                    {
                      value: "onReset",
                      name: "\u91CD\u7F6E\u4E8B\u4EF6"
                    }
                  ],
                  methods: [],
                  api: {},
                  elements: [
                    {
                      type: "Input",
                      name: "\u6587\u672C\u6846",
                      parentId: "SearchForm_bn8hvmoook",
                      id: "Input_a70k4eokqg",
                      config: {
                        props: {
                          formItem: {
                            label: "\u8F93\u5165\u6846",
                            name: "Input_4evwie"
                          },
                          formWrap: {
                            placeholder: "\u8BF7\u8F93\u5165",
                            clearable: false,
                            showPassword: false,
                            readonly: false,
                            disabled: false,
                            showWordLimit: false,
                            size: ""
                          }
                        },
                        scopeStyle: {},
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Input_a70k4eokqg {\n\n}",
                        style: {}
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "default"
                    },
                    {
                      type: "Select",
                      name: "\u4E0B\u62C9\u6846",
                      parentId: "SearchForm_bn8hvmoook",
                      id: "Select_d5kohbfczm",
                      config: {
                        props: {
                          formItem: {
                            label: "\u4E0B\u62C9\u6846",
                            name: "Select_4irsjq"
                          },
                          formWrap: {
                            placeholder: "\u8BF7\u9009\u62E9",
                            clearable: true,
                            filterable: false,
                            multiple: false,
                            disabled: false,
                            size: ""
                          }
                        },
                        style: {
                          width: "220px",
                          padding: "0px"
                        },
                        scopeStyle: {
                          width: "220px",
                          padding: "0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Select_d5kohbfczm {\n\n}"
                      },
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "default"
                    }
                  ],
                  targetSlot: "header"
                }
              ]
            }
          ]
        }
      ]
    },
    TabPanelPage_3t1qzpazm3: {
      type: "TabPanelPage",
      name: "TabPanelPage\u5BB9\u5668",
      parentId: "Tab_eo1xbjh0t4",
      id: "TabPanelPage_3t1qzpazm3",
      config: {
        props: {
          title: "\u6807\u7B7E\u9875\u9762\u677F",
          showHeader: true,
          autoContentHeight: true,
          showSlotHeader: true
        },
        style: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        events: [],
        api: {},
        source: "",
        scopeStyle: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TabPanelPage_3t1qzpazm3 {\n\n}"
      },
      events: [],
      methods: [],
      api: {},
      elements: [
        {
          type: "CardPro",
          name: "Card\u5BB9\u5668",
          parentId: "TabPanelPage_3t1qzpazm3",
          id: "Card_a5n1er90d0",
          config: {
            props: {
              title: "\u5361\u7247\u6807\u9898",
              showHeader: true,
              glassCard: false,
              padding: "20px",
              borderRadius: "10px",
              borderWidth: "1px",
              showHeaderSplitLine: true,
              allowCollapse: true,
              maxContentHeight: "1000px",
              showSlotHeader: true,
              showSlotFooter: false
            },
            style: {
              padding: "0px 20px 20px 20px",
              backgroundColor: "var(--background-color)",
              margin: "0px 0px 0px 0px"
            },
            events: [],
            api: {},
            source: "",
            scopeStyle: {
              padding: "0px 20px 20px 20px",
              backgroundColor: "var(--background-color)",
              margin: "0px 0px 0px 0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_a5n1er90d0 {\n\n}"
          },
          events: [],
          methods: [],
          api: {},
          elements: [
            {
              type: "ChartPro",
              name: "\u4E1A\u52A1\u56FE\u8868",
              parentId: "Card_a5n1er90d0",
              id: "ChartPro_1ei4jeit05",
              config: {
                props: {
                  height: "800px",
                  showZoom: true,
                  showTooltip: true,
                  showMark: false,
                  xAxis: "1\u6708, 2\u6708, 3\u6708, 4\u6708, 5\u6708",
                  grids: [
                    {
                      title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B",
                      unit: ["\u4E07\u5143", "%"],
                      series: [
                        {
                          name: "\u9500\u552E\u989D",
                          type: "line",
                          data: [120, 200, 150, 80, 70],
                          yAxis: "left",
                          stack: ""
                        },
                        {
                          name: "\u589E\u957F\u7387",
                          type: "line",
                          data: [12, 18, 15, 9, 7],
                          yAxis: "right",
                          stack: ""
                        }
                      ]
                    },
                    {
                      title: "\u504F\u5DEE",
                      unit: ["\u504F\u5DEE\uFF08MW\uFF09", ""],
                      series: [
                        {
                          name: "\u7CFB\u52171",
                          type: "bar",
                          data: [],
                          yAxis: "left",
                          stack: ""
                        }
                      ]
                    },
                    {
                      title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B\u51C6\u786E\u7387\u5206\u6790",
                      unit: ["", ""],
                      series: [
                        {
                          name: "\u7CFB\u52171",
                          type: "bar",
                          data: [],
                          yAxis: "left",
                          stack: ""
                        }
                      ]
                    }
                  ]
                },
                style: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  borderRadius: "4px",
                  margin: "0px 0px 0px 0px"
                },
                scopeStyle: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  borderRadius: "4px",
                  margin: "0px 0px 0px 0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.ChartPro_1ei4jeit05 {\n\n}"
              },
              methods: [],
              api: {},
              elements: [],
              targetSlot: "default"
            }
          ],
          targetSlot: "default",
          slots: [
            {
              name: "header",
              elements: [
                {
                  type: "Title",
                  name: "\u6807\u9898",
                  parentId: "Card_a5n1er90d0",
                  id: "Title_ea72h29j70",
                  config: {
                    props: {
                      text: "\u51FA\u529B\u5206\u6790",
                      level: 3
                    },
                    style: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeStyle: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_ea72h29j70 {\n\n}"
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "header"
                }
              ]
            }
          ]
        },
        {
          type: "CardPro",
          name: "Card\u5BB9\u5668",
          parentId: "TabPanelPage_3t1qzpazm3",
          id: "Card_5ncjub0cla",
          config: {
            props: {
              title: "\u5361\u7247\u6807\u9898",
              showHeader: true,
              glassCard: false,
              padding: "20px",
              borderRadius: "10px",
              borderWidth: "1px",
              showHeaderSplitLine: false,
              allowCollapse: false,
              maxContentHeight: "1000px",
              showSlotHeader: true,
              showSlotFooter: false
            },
            style: {
              padding: "20px",
              backgroundColor: "var(--background-color)",
              margin: "12px 0px 0px 0px"
            },
            events: [],
            api: {},
            source: "",
            scopeStyle: {
              padding: "20px",
              backgroundColor: "var(--background-color)",
              margin: "12px 0px 0px 0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_5ncjub0cla {\n\n}"
          },
          events: [],
          methods: [],
          api: {},
          elements: [
            {
              type: "TablePro",
              name: "\u4E1A\u52A1\u8868\u683C",
              parentId: "Card_5ncjub0cla",
              id: "TablePro_5ajf6pw5th",
              config: {
                props: {
                  border: true,
                  stripe: true,
                  showHeader: true,
                  size: "medium",
                  loading: false,
                  emptyText: "\u6682\u65E0\u6570\u636E",
                  rowKey: "id",
                  columns: [
                    {
                      field: "id",
                      title: "ID",
                      width: 80,
                      align: "center",
                      visible: true,
                      sortable: false
                    }
                  ],
                  showSlotHeader: false,
                  showSlotFooter: false,
                  showPagination: false,
                  pageSize: 10,
                  pagerAlign: "right"
                },
                scopeStyle: {
                  padding: "0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TablePro_5ajf6pw5th {\n\n}",
                style: {
                  padding: "0px"
                }
              },
              methods: [],
              api: {},
              elements: [],
              targetSlot: "default"
            }
          ],
          targetSlot: "default",
          slots: [
            {
              name: "header",
              elements: [
                {
                  type: "Title",
                  name: "\u6807\u9898",
                  parentId: "Card_5ncjub0cla",
                  id: "Title_azzwlsnkdw",
                  config: {
                    props: {
                      text: "\u8BE6\u7EC6\u6570\u636E",
                      level: 3
                    },
                    style: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeStyle: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_azzwlsnkdw {\n\n}"
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "header"
                },
                {
                  type: "Div",
                  name: "Div\u5BB9\u5668",
                  parentId: "Card_5ncjub0cla",
                  id: "Div_dhjp4yz39l",
                  config: {
                    props: {},
                    style: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px",
                      display: "block"
                    },
                    events: [],
                    api: {},
                    source: "",
                    scopeStyle: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px",
                      display: "block"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Div_dhjp4yz39l {\n\n}"
                  },
                  events: [],
                  methods: [],
                  api: {},
                  elements: [
                    {
                      type: "Button",
                      name: "\u6309\u94AE",
                      parentId: "Div_dhjp4yz39l",
                      id: "Button_e8hchk9o71",
                      config: {
                        props: {
                          label: "\u6309\u94AE",
                          type: "",
                          size: "",
                          nativeType: "button",
                          plain: false,
                          text: false,
                          link: false,
                          round: false,
                          circle: false,
                          disabled: false,
                          loading: false
                        },
                        style: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeStyle: {
                          backgroundColor: "var(--background-color)",
                          padding: "0px"
                        },
                        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Button_e8hchk9o71 {\n\n}"
                      },
                      events: [
                        {
                          value: "onClick",
                          name: "\u70B9\u51FB\u4E8B\u4EF6"
                        }
                      ],
                      methods: [],
                      api: {},
                      elements: [],
                      targetSlot: "default"
                    }
                  ],
                  targetSlot: "header"
                }
              ]
            }
          ]
        }
      ],
      targetSlot: "default",
      slots: [
        {
          name: "header",
          elements: [
            {
              type: "SearchForm",
              name: "\u641C\u7D22\u8868\u5355",
              parentId: "TabPanelPage_3t1qzpazm3",
              id: "SearchForm_bn8hvmoook",
              config: {
                props: {
                  searchText: "\u67E5\u8BE2",
                  resetText: "\u91CD\u7F6E",
                  size: "",
                  labelPosition: "right",
                  inline: true
                },
                style: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  borderRadius: "4px",
                  margin: "0px 0px 0px 0px"
                },
                scopeStyle: {
                  padding: "20px",
                  backgroundColor: "var(--background-color)",
                  borderRadius: "4px",
                  margin: "0px 0px 0px 0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.SearchForm_bn8hvmoook {\n\n}"
              },
              events: [
                {
                  value: "onSearch",
                  name: "\u67E5\u8BE2\u4E8B\u4EF6"
                },
                {
                  value: "onReset",
                  name: "\u91CD\u7F6E\u4E8B\u4EF6"
                }
              ],
              methods: [],
              api: {},
              elements: [
                {
                  type: "Input",
                  name: "\u6587\u672C\u6846",
                  parentId: "SearchForm_bn8hvmoook",
                  id: "Input_a70k4eokqg",
                  config: {
                    props: {
                      formItem: {
                        label: "\u8F93\u5165\u6846",
                        name: "Input_4evwie"
                      },
                      formWrap: {
                        placeholder: "\u8BF7\u8F93\u5165",
                        clearable: false,
                        showPassword: false,
                        readonly: false,
                        disabled: false,
                        showWordLimit: false,
                        size: ""
                      }
                    },
                    scopeStyle: {},
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Input_a70k4eokqg {\n\n}",
                    style: {}
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "default"
                },
                {
                  type: "Select",
                  name: "\u4E0B\u62C9\u6846",
                  parentId: "SearchForm_bn8hvmoook",
                  id: "Select_d5kohbfczm",
                  config: {
                    props: {
                      formItem: {
                        label: "\u4E0B\u62C9\u6846",
                        name: "Select_4irsjq"
                      },
                      formWrap: {
                        placeholder: "\u8BF7\u9009\u62E9",
                        clearable: true,
                        filterable: false,
                        multiple: false,
                        disabled: false,
                        size: ""
                      }
                    },
                    style: {
                      width: "220px",
                      padding: "0px"
                    },
                    scopeStyle: {
                      width: "220px",
                      padding: "0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Select_d5kohbfczm {\n\n}"
                  },
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "default"
                }
              ],
              targetSlot: "header"
            }
          ]
        }
      ]
    },
    SearchForm_bn8hvmoook: {
      type: "SearchForm",
      name: "\u641C\u7D22\u8868\u5355",
      parentId: "TabPanelPage_3t1qzpazm3",
      id: "SearchForm_bn8hvmoook",
      config: {
        props: {
          searchText: "\u67E5\u8BE2",
          resetText: "\u91CD\u7F6E",
          size: "",
          labelPosition: "right",
          inline: true
        },
        style: {
          padding: "20px",
          backgroundColor: "var(--background-color)",
          borderRadius: "4px",
          margin: "0px 0px 0px 0px"
        },
        scopeStyle: {
          padding: "20px",
          backgroundColor: "var(--background-color)",
          borderRadius: "4px",
          margin: "0px 0px 0px 0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.SearchForm_bn8hvmoook {\n\n}",
        events: [
          {
            nickName: "\u67E5\u8BE2\u4E8B\u4EF6",
            eventName: "onSearch",
            actions: [
              {
                type: "callApi",
                params: { apiId: "userList", args: { keyword: "{{ vars.keyword }}" } }
              },
              {
                type: "message",
                params: { content: "\u4F60\u67E5\u7684\u662F: {{ vars.keyword }}", type: "success" }
              }
            ]
          }
        ]
      },
      events: [
        {
          value: "onSearch",
          name: "\u67E5\u8BE2\u4E8B\u4EF6"
        },
        {
          value: "onReset",
          name: "\u91CD\u7F6E\u4E8B\u4EF6"
        }
      ],
      methods: [],
      api: {},
      elements: [
        {
          type: "Input",
          name: "\u6587\u672C\u6846",
          parentId: "SearchForm_bn8hvmoook",
          id: "Input_a70k4eokqg",
          config: {
            props: {
              formItem: {
                label: "\u8F93\u5165\u6846",
                name: "Input_4evwie"
              },
              formWrap: {
                placeholder: "\u8BF7\u8F93\u5165",
                clearable: false,
                showPassword: false,
                readonly: false,
                disabled: false,
                showWordLimit: false,
                size: ""
              }
            },
            scopeStyle: {},
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Input_a70k4eokqg {\n\n}",
            style: {}
          },
          methods: [],
          api: {},
          elements: [],
          targetSlot: "default"
        },
        {
          type: "Select",
          name: "\u4E0B\u62C9\u6846",
          parentId: "SearchForm_bn8hvmoook",
          id: "Select_d5kohbfczm",
          config: {
            props: {
              formItem: {
                label: "\u4E0B\u62C9\u6846",
                name: "Select_4irsjq"
              },
              formWrap: {
                placeholder: "\u8BF7\u9009\u62E9",
                clearable: true,
                filterable: false,
                multiple: false,
                disabled: false,
                size: ""
              }
            },
            style: {
              width: "220px",
              padding: "0px"
            },
            scopeStyle: {
              width: "220px",
              padding: "0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Select_d5kohbfczm {\n\n}"
          },
          methods: [],
          api: {},
          elements: [],
          targetSlot: "default"
        }
      ],
      targetSlot: "header"
    },
    Input_a70k4eokqg: {
      type: "Input",
      name: "\u6587\u672C\u6846",
      parentId: "SearchForm_bn8hvmoook",
      id: "Input_a70k4eokqg",
      config: {
        props: {
          formItem: {
            label: "\u8F93\u5165\u6846",
            name: "keyword"
          },
          formWrap: {
            placeholder: "\u8BF7\u8F93\u5165",
            clearable: false,
            showPassword: false,
            readonly: false,
            disabled: false,
            showWordLimit: false,
            size: ""
          }
        },
        scopeStyle: {},
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Input_a70k4eokqg {\n\n}",
        style: {}
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "default"
    },
    Select_d5kohbfczm: {
      type: "Select",
      name: "\u4E0B\u62C9\u6846",
      parentId: "SearchForm_bn8hvmoook",
      id: "Select_d5kohbfczm",
      config: {
        props: {
          formItem: {
            label: "\u4E0B\u62C9\u6846",
            name: "Select_4irsjq"
          },
          formWrap: {
            placeholder: "\u8BF7\u9009\u62E9",
            clearable: true,
            filterable: false,
            multiple: false,
            disabled: false,
            size: ""
          }
        },
        style: {
          width: "220px",
          padding: "0px"
        },
        scopeStyle: {
          width: "220px",
          padding: "0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Select_d5kohbfczm {\n\n}"
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "default"
    },
    Card_a5n1er90d0: {
      type: "CardPro",
      name: "Card\u5BB9\u5668",
      parentId: "TabPanelPage_3t1qzpazm3",
      id: "Card_a5n1er90d0",
      config: {
        props: {
          title: "\u5361\u7247\u6807\u9898",
          showHeader: true,
          glassCard: false,
          padding: "20px",
          borderRadius: "10px",
          borderWidth: "1px",
          showHeaderSplitLine: true,
          allowCollapse: true,
          maxContentHeight: "1000px",
          showSlotHeader: true,
          showSlotFooter: false
        },
        style: {
          padding: "0px 20px 20px 20px",
          backgroundColor: "var(--background-color)",
          margin: "0px 0px 0px 0px"
        },
        events: [],
        api: {},
        source: "",
        scopeStyle: {
          padding: "0px 20px 20px 20px",
          backgroundColor: "var(--background-color)",
          margin: "0px 0px 0px 0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_a5n1er90d0 {\n\n}"
      },
      events: [],
      methods: [],
      api: {},
      elements: [
        {
          type: "ChartPro",
          name: "\u4E1A\u52A1\u56FE\u8868",
          parentId: "Card_a5n1er90d0",
          id: "ChartPro_1ei4jeit05",
          config: {
            props: {
              height: "800px",
              showZoom: true,
              showTooltip: true,
              showMark: false,
              xAxis: "1\u6708, 2\u6708, 3\u6708, 4\u6708, 5\u6708",
              grids: [
                {
                  title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B",
                  unit: ["\u4E07\u5143", "%"],
                  series: [
                    {
                      name: "\u9500\u552E\u989D",
                      type: "line",
                      data: [120, 200, 150, 80, 70],
                      yAxis: "left",
                      stack: ""
                    },
                    {
                      name: "\u589E\u957F\u7387",
                      type: "line",
                      data: [12, 18, 15, 9, 7],
                      yAxis: "right",
                      stack: ""
                    }
                  ]
                },
                {
                  title: "\u504F\u5DEE",
                  unit: ["\u504F\u5DEE\uFF08MW\uFF09", ""],
                  series: [
                    {
                      name: "\u7CFB\u52171",
                      type: "bar",
                      data: [],
                      yAxis: "left",
                      stack: ""
                    }
                  ]
                },
                {
                  title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B\u51C6\u786E\u7387\u5206\u6790",
                  unit: ["", ""],
                  series: [
                    {
                      name: "\u7CFB\u52171",
                      type: "bar",
                      data: [],
                      yAxis: "left",
                      stack: ""
                    }
                  ]
                }
              ]
            },
            style: {
              padding: "20px",
              backgroundColor: "var(--background-color)",
              borderRadius: "4px",
              margin: "0px 0px 0px 0px"
            },
            scopeStyle: {
              padding: "20px",
              backgroundColor: "var(--background-color)",
              borderRadius: "4px",
              margin: "0px 0px 0px 0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.ChartPro_1ei4jeit05 {\n\n}"
          },
          methods: [],
          api: {},
          elements: [],
          targetSlot: "default"
        }
      ],
      targetSlot: "default",
      slots: [
        {
          name: "header",
          elements: [
            {
              type: "Title",
              name: "\u6807\u9898",
              parentId: "Card_a5n1er90d0",
              id: "Title_ea72h29j70",
              config: {
                props: {
                  text: "\u51FA\u529B\u5206\u6790",
                  level: 3
                },
                style: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                scopeStyle: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_ea72h29j70 {\n\n}"
              },
              methods: [],
              api: {},
              elements: [],
              targetSlot: "header"
            }
          ]
        }
      ]
    },
    Title_ea72h29j70: {
      type: "Title",
      name: "\u6807\u9898",
      parentId: "Card_a5n1er90d0",
      id: "Title_ea72h29j70",
      config: {
        props: {
          text: "\u51FA\u529B\u5206\u6790",
          level: 3
        },
        style: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        scopeStyle: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_ea72h29j70 {\n\n}"
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "header"
    },
    ChartPro_1ei4jeit05: {
      type: "ChartPro",
      name: "\u4E1A\u52A1\u56FE\u8868",
      parentId: "Card_a5n1er90d0",
      id: "ChartPro_1ei4jeit05",
      config: {
        props: {
          showZoom: true,
          showTooltip: true,
          showMark: false,
          xAxis: "1\u6708, 2\u6708, 3\u6708, 4\u6708, 5\u6708",
          xField: "month",
          dataField: "list",
          seriesConfigField: "seriesConfig",
          grids: [
            {
              title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B",
              unit: ["\u4E07\u5143", "%"],
              series: [
                {
                  name: "\u9500\u552E\u989D",
                  type: "line",
                  data: [120, 200, 150, 80, 70],
                  yAxis: "left",
                  stack: "",
                  field: "sales"
                },
                {
                  name: "\u589E\u957F\u7387",
                  type: "line",
                  data: [12, 18, 15, 9, 7],
                  yAxis: "right",
                  stack: "",
                  field: "growth"
                }
              ]
            },
            {
              title: "\u504F\u5DEE",
              unit: ["\u504F\u5DEE\uFF08MW\uFF09", ""],
              series: [
                {
                  name: "\u504F\u5DEE",
                  type: "bar",
                  data: [],
                  yAxis: "left",
                  stack: "",
                  field: "deviation"
                }
              ]
            },
            {
              title: "\u539F\u59CB\u529F\u7387\u9884\u6D4B\u51C6\u786E\u7387\u5206\u6790",
              unit: ["", ""],
              series: [
                {
                  name: "\u51C6\u786E\u7387",
                  type: "bar",
                  data: [],
                  yAxis: "left",
                  stack: "",
                  field: "accuracy"
                }
              ]
            }
          ]
        },
        api: {
          apiId: "salesChart",
          sourceField: ""
        },
        style: {
          height: "800px",
          padding: "20px",
          backgroundColor: "var(--background-color)",
          borderRadius: "4px",
          margin: "0px 0px 0px 0px"
        },
        scopeStyle: {
          height: "800px",
          padding: "20px",
          backgroundColor: "var(--background-color)",
          borderRadius: "4px",
          margin: "0px 0px 0px 0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.ChartPro_1ei4jeit05 {\n\n}"
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "default"
    },
    Card_5ncjub0cla: {
      type: "CardPro",
      name: "Card\u5BB9\u5668",
      parentId: "TabPanelPage_3t1qzpazm3",
      id: "Card_5ncjub0cla",
      config: {
        props: {
          title: "\u5361\u7247\u6807\u9898",
          showHeader: true,
          glassCard: false,
          padding: "20px",
          borderRadius: "10px",
          borderWidth: "1px",
          showHeaderSplitLine: false,
          allowCollapse: false,
          maxContentHeight: "1000px",
          showSlotHeader: true,
          showSlotFooter: false
        },
        style: {
          padding: "20px",
          backgroundColor: "var(--background-color)",
          margin: "12px 0px 0px 0px"
        },
        events: [],
        api: {},
        source: "",
        scopeStyle: {
          padding: "20px",
          backgroundColor: "var(--background-color)",
          margin: "12px 0px 0px 0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Card_5ncjub0cla {\n\n}"
      },
      events: [],
      methods: [],
      api: {},
      elements: [
        {
          type: "TablePro",
          name: "\u4E1A\u52A1\u8868\u683C",
          parentId: "Card_5ncjub0cla",
          id: "TablePro_5ajf6pw5th",
          config: {
            props: {
              border: true,
              stripe: true,
              showHeader: true,
              size: "medium",
              loading: false,
              emptyText: "\u6682\u65E0\u6570\u636E",
              rowKey: "id",
              columns: [
                {
                  field: "id",
                  title: "ID",
                  width: 80,
                  align: "center",
                  visible: true,
                  sortable: false
                }
              ],
              showSlotHeader: false,
              showSlotFooter: false,
              showPagination: false,
              pageSize: 10,
              pagerAlign: "right"
            },
            scopeStyle: {
              padding: "0px"
            },
            scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TablePro_5ajf6pw5th {\n\n}",
            style: {
              padding: "0px"
            }
          },
          methods: [],
          api: {},
          elements: [],
          targetSlot: "default"
        }
      ],
      targetSlot: "default",
      slots: [
        {
          name: "header",
          elements: [
            {
              type: "Title",
              name: "\u6807\u9898",
              parentId: "Card_5ncjub0cla",
              id: "Title_azzwlsnkdw",
              config: {
                props: {
                  text: "\u8BE6\u7EC6\u6570\u636E",
                  level: 3
                },
                style: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                scopeStyle: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_azzwlsnkdw {\n\n}"
              },
              methods: [],
              api: {},
              elements: [],
              targetSlot: "header"
            },
            {
              type: "Div",
              name: "Div\u5BB9\u5668",
              parentId: "Card_5ncjub0cla",
              id: "Div_dhjp4yz39l",
              config: {
                props: {},
                style: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px",
                  display: "block"
                },
                events: [],
                api: {},
                source: "",
                scopeStyle: {
                  backgroundColor: "var(--background-color)",
                  padding: "0px",
                  display: "block"
                },
                scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Div_dhjp4yz39l {\n\n}"
              },
              events: [],
              methods: [],
              api: {},
              elements: [
                {
                  type: "Button",
                  name: "\u6309\u94AE",
                  parentId: "Div_dhjp4yz39l",
                  id: "Button_e8hchk9o71",
                  config: {
                    props: {
                      label: "\u6309\u94AE",
                      type: "",
                      size: "",
                      nativeType: "button",
                      plain: false,
                      text: false,
                      link: false,
                      round: false,
                      circle: false,
                      disabled: false,
                      loading: false
                    },
                    style: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeStyle: {
                      backgroundColor: "var(--background-color)",
                      padding: "0px"
                    },
                    scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Button_e8hchk9o71 {\n\n}"
                  },
                  events: [
                    {
                      value: "onClick",
                      name: "\u70B9\u51FB\u4E8B\u4EF6"
                    }
                  ],
                  methods: [],
                  api: {},
                  elements: [],
                  targetSlot: "default"
                }
              ],
              targetSlot: "header"
            }
          ]
        }
      ]
    },
    Title_azzwlsnkdw: {
      type: "Title",
      name: "\u6807\u9898",
      parentId: "Card_5ncjub0cla",
      id: "Title_azzwlsnkdw",
      config: {
        props: {
          text: "\u8BE6\u7EC6\u6570\u636E",
          level: 3
        },
        style: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        scopeStyle: {
          backgroundColor: "var(--background-color)",
          padding: "0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.Title_azzwlsnkdw {\n\n}"
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "header"
    },
    TablePro_5ajf6pw5th: {
      type: "TablePro",
      name: "\u4E1A\u52A1\u8868\u683C",
      parentId: "Card_5ncjub0cla",
      id: "TablePro_5ajf6pw5th",
      config: {
        props: {
          border: true,
          stripe: true,
          showHeader: true,
          size: "medium",
          loading: false,
          emptyText: "\u6682\u65E0\u6570\u636E",
          rowKey: "id",
          columns: [
            {
              field: "id",
              title: "ID",
              width: 80,
              align: "center",
              visible: true,
              sortable: false
            },
            {
              field: "name",
              title: "\u59D3\u540D",
              width: 120,
              align: "center",
              visible: true,
              sortable: false
            },
            {
              field: "age",
              title: "\u5E74\u9F84",
              width: 100,
              align: "center",
              visible: true,
              sortable: false
            }
          ],
          showSlotHeader: false,
          showSlotFooter: false,
          showPagination: false,
          pageSize: 10,
          pagerAlign: "right"
        },
        scopeStyle: {
          padding: "0px"
        },
        scopeCss: "/* \u8BF7\u5728\u6B64\u5904\u6DFB\u52A0\u6837\u5F0F*/\n.TablePro_5ajf6pw5th {\n\n}",
        style: {
          padding: "0px"
        },
        api: {
          apiId: "userList",
          sourceField: ""
        }
      },
      methods: [],
      api: {},
      elements: [],
      targetSlot: "default"
    }
  }
};

async function seedData() {
  const timestamp = now();
  const roles = [
    {
      id: "r_admin",
      code: "admin",
      name: "\u8D85\u7EA7\u7BA1\u7406\u5458",
      description: "\u62E5\u6709\u5168\u90E8\u6743\u9650",
      menuCodes: ["*"],
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "r_user",
      code: "user",
      name: "\u666E\u901A\u7528\u6237",
      description: "\u53EF\u67E5\u770B\u9875\u9762/\u6A21\u677F/\u770B\u677F/\u8BBE\u7F6E",
      menuCodes: ["dashboard", "pages", "templates", "settings"],
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  const users = [
    {
      id: "u_admin",
      username: "admin",
      password: "admin123",
      nickname: "\u8D85\u7EA7\u7BA1\u7406\u5458",
      roleIds: ["r_admin"],
      status: 1,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "u_user",
      username: "user",
      password: "user123",
      nickname: "\u666E\u901A\u7528\u6237",
      roleIds: ["r_user"],
      status: 1,
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("roles", roles);
  await writeTable("users", users);
  const menus = [
    {
      id: "m_dashboard",
      parentId: null,
      code: "dashboard",
      label: "\u6570\u636E\u770B\u677F",
      icon: "ep/monitor",
      path: "/admin/dashboard",
      sort: 0,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_pages",
      parentId: null,
      code: "pages",
      label: "\u9875\u9762\u7BA1\u7406",
      icon: "ep/document",
      path: "/admin/pages",
      sort: 1,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_pages_trash",
      parentId: "m_pages",
      code: "pages.trash",
      label: "\u56DE\u6536\u7AD9",
      icon: "ep/delete",
      path: "/admin/pages/trash",
      sort: 0,
      visible: false,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_modules",
      parentId: null,
      code: "modules",
      label: "\u6A21\u5757\u7BA1\u7406",
      icon: "ep/box",
      path: "/admin/modules",
      sort: 2,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_templates",
      parentId: null,
      code: "templates",
      label: "\u6A21\u677F\u7BA1\u7406",
      icon: "ep/files",
      path: "/admin/templates",
      sort: 3,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_assets",
      parentId: null,
      code: "assets",
      label: "\u8D44\u4EA7\u7BA1\u7406",
      icon: "ep/briefcase",
      sort: 4,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_dicts",
      parentId: "m_assets",
      code: "dicts",
      label: "\u5B57\u5178\u7BA1\u7406",
      icon: "ep/collection",
      path: "/admin/assets/dicts",
      sort: 0,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_stylesets",
      parentId: "m_assets",
      code: "stylesets",
      label: "\u6837\u5F0F\u96C6\u7BA1\u7406",
      icon: "ep/brush",
      path: "/admin/assets/stylesets",
      sort: 1,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_datasources",
      parentId: "m_assets",
      code: "datasources",
      label: "\u6570\u636E\u6E90\u7BA1\u7406",
      icon: "ep/connection",
      path: "/admin/assets/datasources",
      sort: 2,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_variables",
      parentId: "m_assets",
      code: "variables",
      label: "\u53D8\u91CF\u7BA1\u7406",
      icon: "ep/operation",
      path: "/admin/assets/variables",
      sort: 3,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_components",
      parentId: "m_assets",
      code: "components",
      label: "\u7EC4\u4EF6\u7BA1\u7406",
      icon: "ep/cpu",
      path: "/admin/assets/components",
      sort: 4,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_system",
      parentId: null,
      code: "system",
      label: "\u7CFB\u7EDF\u7BA1\u7406",
      icon: "ep/setting",
      sort: 5,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_users",
      parentId: "m_system",
      code: "users",
      label: "\u7528\u6237\u7BA1\u7406",
      icon: "ep/user",
      path: "/admin/system/users",
      sort: 0,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_roles",
      parentId: "m_system",
      code: "roles",
      label: "\u89D2\u8272\u7BA1\u7406",
      icon: "ep/user-filled",
      path: "/admin/system/roles",
      sort: 1,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_menus",
      parentId: "m_system",
      code: "menus",
      label: "\u83DC\u5355\u7BA1\u7406",
      icon: "ep/menu",
      path: "/admin/system/menus",
      sort: 2,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_logs",
      parentId: "m_system",
      code: "logs",
      label: "\u64CD\u4F5C\u65E5\u5FD7",
      icon: "ep/document",
      path: "/admin/system/logs",
      sort: 3,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "m_settings",
      parentId: "m_system",
      code: "settings",
      label: "\u7CFB\u7EDF\u8BBE\u7F6E",
      icon: "ep/tools",
      path: "/admin/system/settings",
      sort: 4,
      visible: true,
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("menus", menus);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const mainSchema = clone(pageData);
  const draftSchema = clone(pageData);
  draftSchema.pageId = "pg_draft_001";
  draftSchema.pageName = "\u4EA7\u54C1\u4E2D\u5FC3";
  draftSchema.moduleId = "mod_shaanxi";
  const pages = [
    {
      id: mainSchema.pageId,
      name: mainSchema.pageName,
      description: "\u73B0\u8D27\u4EA4\u6613\u4E1A\u52A1\u770B\u677F",
      status: "published",
      version: 1,
      author: "admin",
      preview_img: mainSchema.preview_img || "",
      moduleId: mainSchema.moduleId || null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    },
    {
      id: draftSchema.pageId,
      name: draftSchema.pageName,
      description: "\u4EA7\u54C1\u4E2D\u5FC3\uFF08\u8349\u7A3F\uFF09",
      status: "draft",
      version: 1,
      author: "admin",
      preview_img: draftSchema.preview_img || "",
      moduleId: draftSchema.moduleId || null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    }
  ];
  await writeTable("pages", pages);
  await writeTable("page_schemas", [
    { pageId: mainSchema.pageId, schema: mainSchema },
    { pageId: draftSchema.pageId, schema: draftSchema }
  ]);
  const versions = [
    {
      id: genId("ver"),
      pageId: mainSchema.pageId,
      version: 1,
      operator: "admin",
      remark: "\u9996\u6B21\u53D1\u5E03",
      createdAt: timestamp,
      schema: mainSchema
    }
  ];
  await writeTable("page_versions", versions);
  const templateSchema = clone(pageData);
  templateSchema.pageId = "tpl_001";
  templateSchema.pageName = "\u6570\u636E\u770B\u677F\u6A21\u677F";
  const templates = [
    {
      id: "tpl_001",
      name: "\u6570\u636E\u770B\u677F\u6A21\u677F",
      description: "\u57FA\u4E8E\u73B0\u8D27\u4EA4\u6613\u9875\u9762\u7684\u793A\u4F8B\u6A21\u677F",
      preview_img: "",
      author: "admin",
      createdAt: timestamp,
      updatedAt: timestamp,
      schema: templateSchema
    }
  ];
  await writeTable("templates", templates);
  const modules = [
    {
      id: "mod_shanxi",
      code: "shanxi",
      name: "\u5C71\u897F\u65B0\u80FD\u6E90",
      description: "\u5C71\u897F\u65B0\u80FD\u6E90\u4E1A\u52A1\u57DF",
      status: "enabled",
      leader: "admin",
      icon: "ep/box",
      envs: {
        dev: { apiPrefix: "/api", baseUrl: "http://localhost:4000", timeout: 1e4, headers: {} },
        prd: { apiPrefix: "/api", baseUrl: "https://api.shanxi.example.com", timeout: 15e3, headers: {} }
      },
      styleSetIds: ["style_shanxi_green", "style_corporate_blue", "style_dark"],
      defaultDictScopes: [],
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "mod_shaanxi",
      code: "shaanxi",
      name: "\u9655\u897F\u65B0\u80FD\u6E90",
      description: "\u9655\u897F\u65B0\u80FD\u6E90\u4E1A\u52A1\u57DF",
      status: "enabled",
      leader: "admin",
      icon: "ep/box",
      envs: {
        dev: { apiPrefix: "/api", baseUrl: "http://localhost:4000", timeout: 1e4, headers: {} },
        prd: { apiPrefix: "/api", baseUrl: "https://api.shaanxi.example.com", timeout: 15e3, headers: {} }
      },
      styleSetIds: ["style_shaanxi_orange", "style_tech_purple", "style_dark"],
      defaultDictScopes: [],
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("modules", modules);
  const styleSets = [
    {
      id: "style_shanxi_green",
      code: "shanxi_green",
      name: "\u5C71\u897F\u7EFF\u4E3B\u9898",
      description: "\u5C71\u897F\u65B0\u80FD\u6E90\u6A21\u5757\u4E3B\u9898\uFF08\u7EFF\u8272\u54C1\u724C\u8272\uFF09",
      status: "enabled",
      tokens: {
        "--primary-color": "#07c160",
        "--primary-color-foreground": "#ffffff",
        "--foreground-color": "#1a2a3a",
        "--foreground-color-secondary": "#5c6b7a",
        "--foreground-color-emphasis": "#0a1628",
        "--foreground-color-active": "#07c160",
        "--background-color": "#f5f7fa",
        "--background-color-subtle": "#eef1f6",
        "--background-color-emphasis": "#e8ecf2",
        "--background-color-white": "#ffffff",
        "--border-color": "#dce1e8",
        "--border-radius": "6px"
      },
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "style_shaanxi_orange",
      code: "shaanxi_orange",
      name: "\u9655\u897F\u6A59\u4E3B\u9898",
      description: "\u9655\u897F\u65B0\u80FD\u6E90\u6A21\u5757\u4E3B\u9898\uFF08\u6A59\u8272\u54C1\u724C\u8272\uFF09",
      status: "enabled",
      tokens: {
        "--primary-color": "#ff7d00",
        "--primary-color-foreground": "#ffffff",
        "--foreground-color": "#2d1f0e",
        "--foreground-color-secondary": "#8a6d3b",
        "--foreground-color-emphasis": "#1a1008",
        "--foreground-color-active": "#ff7d00",
        "--background-color": "#fdf8f0",
        "--background-color-subtle": "#faf0e0",
        "--background-color-emphasis": "#f5e6cc",
        "--background-color-white": "#ffffff",
        "--border-color": "#ecd5b3",
        "--border-radius": "8px"
      },
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "style_corporate_blue",
      code: "corporate_blue",
      name: "\u4F01\u4E1A\u84DD\u4E3B\u9898",
      description: "\u901A\u7528\u4F01\u4E1A\u7EA7\u84DD\u8272\u4E3B\u9898\uFF08\u7A33\u91CD\u5546\u52A1\u98CE\uFF09",
      status: "enabled",
      tokens: {
        "--primary-color": "#1677ff",
        "--primary-color-foreground": "#ffffff",
        "--foreground-color": "#141414",
        "--foreground-color-secondary": "#595959",
        "--foreground-color-emphasis": "#000000",
        "--foreground-color-active": "#1677ff",
        "--background-color": "#f5f5f5",
        "--background-color-subtle": "#fafafa",
        "--background-color-emphasis": "#e6e6e6",
        "--background-color-white": "#ffffff",
        "--overlay-color": "rgba(0,0,0,0.45)",
        "--border-color": "#d9d9d9",
        "--border-radius": "6px"
      },
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "style_tech_purple",
      code: "tech_purple",
      name: "\u79D1\u6280\u7D2B\u4E3B\u9898",
      description: "\u79D1\u6280\u611F\u7D2B\u8272\u4E3B\u9898\uFF08\u521B\u65B0\u6280\u672F\u98CE\u683C\uFF09",
      status: "enabled",
      tokens: {
        "--primary-color": "#722ed1",
        "--primary-color-foreground": "#ffffff",
        "--foreground-color": "#1d1029",
        "--foreground-color-secondary": "#6b5a7d",
        "--foreground-color-emphasis": "#0e0816",
        "--foreground-color-active": "#722ed1",
        "--background-color": "#f8f5fc",
        "--background-color-subtle": "#f0eaf7",
        "--background-color-emphasis": "#e3d8f0",
        "--background-color-glass": "rgba(255,255,255,0.8)",
        "--background-color-white": "#ffffff",
        "--border-color": "#d3bfe8",
        "--border-radius": "10px"
      },
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "style_dark",
      code: "dark",
      name: "\u6DF1\u8272\u4E3B\u9898",
      description: "\u5168\u5C40\u6DF1\u8272\u6A21\u5F0F\uFF08\u62A4\u773C\u6697\u8272\u98CE\u683C\uFF09",
      status: "enabled",
      tokens: {
        "--primary-color": "#4096ff",
        "--primary-color-foreground": "#ffffff",
        "--foreground-color": "#e8e8e8",
        "--foreground-color-secondary": "#8a8a8a",
        "--foreground-color-emphasis": "#ffffff",
        "--foreground-color-active": "#4096ff",
        "--background-color": "#141414",
        "--background-color-subtle": "#1f1f1f",
        "--background-color-emphasis": "#2a2a2a",
        "--background-color-glass": "rgba(20,20,20,0.85)",
        "--background-color-white": "#1a1a1a",
        "--overlay-color": "rgba(0,0,0,0.65)",
        "--border-color": "#3a3a3a",
        "--border-radius": "6px"
      },
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("styleSets", styleSets);
  const dataSources = [
    {
      id: "ds_user_list",
      code: "user_list",
      name: "\u7528\u6237\u5217\u8868",
      moduleId: "mod_shanxi",
      status: "enabled",
      description: "\u5C71\u897F\u65B0\u80FD\u6E90\u7528\u6237\u5217\u8868\uFF08HTTP GET\uFF09",
      sourceType: "api",
      autoLoad: true,
      url: "/api/shanxi/users",
      method: "GET",
      baseApi: "/api/shanxi/users",
      stgApi: "https://stg.shanxi.example.com/api/users",
      prdApi: "https://api.shanxi.example.com/api/users",
      timeout: 1e4,
      headers: {},
      params: { page: 1, pageSize: 20 },
      result: { code: "code", codeValue: 0, data: "data", msg: "msg" },
      mockData: {
        code: 0,
        msg: "ok",
        data: {
          list: [
            { id: 1, name: "\u5F20\u4E09", status: "running" },
            { id: 2, name: "\u674E\u56DB", status: "stopped" }
          ],
          total: 2
        }
      },
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "ds_sales_static",
      code: "sales_static",
      name: "\u9500\u552E\u7EDF\u8BA1\uFF08\u9759\u6001\uFF09",
      moduleId: "mod_shanxi",
      status: "enabled",
      description: "\u9500\u552E\u7EDF\u8BA1\u9759\u6001\u6570\u636E\uFF08\u65E0\u9700\u8BF7\u6C42\uFF09",
      sourceType: "static",
      autoLoad: true,
      data: [
        { month: "1\u6708", sales: 1200 },
        { month: "2\u6708", sales: 1500 },
        { month: "3\u6708", sales: 1300 }
      ],
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("dataSources", dataSources);
  const variables = [
    {
      id: "var_site_name",
      code: "site_name",
      name: "\u7AD9\u70B9\u540D\u79F0",
      moduleId: "mod_shanxi",
      valueType: "string",
      value: "\u5C71\u897F\u65B0\u80FD\u6E90",
      description: "\u5168\u7AD9\u7EDF\u4E00\u7AD9\u70B9\u540D\u79F0",
      status: "enabled",
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "var_page_size",
      code: "page_size",
      name: "\u5217\u8868\u5206\u9875\u5927\u5C0F",
      moduleId: "mod_shanxi",
      valueType: "number",
      value: 20,
      description: "\u5217\u8868\u9ED8\u8BA4\u6BCF\u9875\u6761\u6570",
      status: "enabled",
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "var_show_online",
      code: "show_online",
      name: "\u662F\u5426\u663E\u793A\u5728\u7EBF\u72B6\u6001",
      moduleId: "mod_shanxi",
      valueType: "boolean",
      value: true,
      description: "\u63A7\u5236\u8BBE\u5907\u5217\u8868\u662F\u5426\u5C55\u793A\u5728\u7EBF\u5217",
      status: "enabled",
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("variables", variables);
  const compCardId = "Card_device_seed";
  const compTitleId = "Title_device_seed";
  const compTextId = "Text_device_seed";
  const mkConfig = (props) => ({
    props,
    style: {},
    scopeStyle: {},
    scopeCss: "",
    events: [],
    api: { apiId: null, sourceField: "" },
    source: ""
  });
  const compChildren = [
    {
      id: compTitleId,
      type: "Title",
      name: "\u8FD0\u884C\u4E2D",
      parentId: compCardId,
      config: mkConfig({ text: "2 \u53F0\u8FD0\u884C\u4E2D", level: 4 }),
      methods: [],
      api: {}
    },
    {
      id: compTextId,
      type: "Text",
      name: "\u98CE\u673A\u603B\u6570",
      parentId: compCardId,
      config: mkConfig({ text: "\u98CE\u673A\u603B\u6570 12 \u53F0\uFF0C\u5728\u7EBF\u7387 96%" }),
      methods: [],
      api: {}
    }
  ];
  const components = [
    {
      id: "comp_device_status",
      code: "device_status_card",
      name: "\u8BBE\u5907\u72B6\u6001\u5361",
      moduleId: "mod_shanxi",
      description: "\u8BBE\u5907\u72B6\u6001\u6982\u89C8\u5361\u7247\uFF08Card \u2192 \u6807\u9898 + \u6587\u672C\uFF09",
      status: "published",
      visibility: "module",
      version: 1,
      author: "admin",
      createdAt: timestamp,
      updatedAt: timestamp,
      content: {
        elements: [
          {
            id: compCardId,
            type: "CardPro",
            name: "\u8BBE\u5907\u72B6\u6001\u5361",
            parentId: void 0,
            elements: [
              { id: compTitleId, type: "Title", name: "\u8FD0\u884C\u4E2D", parentId: compCardId, elements: [] },
              { id: compTextId, type: "Text", name: "\u98CE\u673A\u603B\u6570", parentId: compCardId, elements: [] }
            ]
          }
        ],
        elementsMap: {
          [compCardId]: {
            id: compCardId,
            type: "CardPro",
            name: "\u8BBE\u5907\u72B6\u6001\u5361",
            parentId: void 0,
            config: mkConfig({ title: "\u8BBE\u5907\u72B6\u6001\u5361", bordered: true }),
            methods: [],
            api: {}
          },
          [compTitleId]: compChildren[0],
          [compTextId]: compChildren[1]
        }
      }
    }
  ];
  await writeTable("components", components);
  const dicts = [
    {
      id: "dict_device_status",
      dictType: "device_status",
      dictTypeName: "\u8BBE\u5907\u72B6\u6001",
      moduleId: null,
      items: [
        { code: "running", label: "\u8FD0\u884C\u4E2D", sort: 1 },
        { code: "stopped", label: "\u5DF2\u505C\u673A", sort: 2 },
        { code: "fault", label: "\u6545\u969C", sort: 3 }
      ],
      remark: "\u5168\u5C40\u5B57\u5178\uFF1A\u8BBE\u5907\u8FD0\u884C\u72B6\u6001",
      createdAt: timestamp,
      updatedAt: timestamp
    },
    {
      id: "dict_energy_type",
      dictType: "energy_type",
      dictTypeName: "\u80FD\u6E90\u7C7B\u578B",
      moduleId: "mod_shanxi",
      items: [
        { code: "wind", label: "\u98CE\u7535", sort: 1 },
        { code: "solar", label: "\u5149\u4F0F", sort: 2 },
        { code: "storage", label: "\u50A8\u80FD", sort: 3 }
      ],
      remark: "\u5C71\u897F\u65B0\u80FD\u6E90\u6A21\u5757\u7EA7\u5B57\u5178",
      createdAt: timestamp,
      updatedAt: timestamp
    }
  ];
  await writeTable("dicts", dicts);
  const visits = [];
  for (let index = 29; index >= 0; index--) {
    const date = dateOf(new Date(Date.now() - index * 864e5));
    visits.push({ date, visits: 40 + Math.floor(Math.random() * 160) });
  }
  await writeTable("visits", visits);
  const settings = {
    siteName: "\u667A\u80FD\u7EC4\u4EF6\u5E93\u5E73\u53F0",
    logo: "",
    footer: "\xA9 2026 Free Code. All rights reserved.",
    enableRegister: false,
    enableReview: false,
    theme: "light",
    language: "zh-CN",
    icp: ""
  };
  await writeObject("settings", settings);
  const t5 = now();
  const componentConfigs = [
    // 场景组件
    {
      id: genId("cc"),
      type: "SearchForm",
      source: "system",
      name: "\u641C\u7D22\u8868\u5355",
      groupName: "Scene",
      sort: 0,
      disabled: false,
      childTypes: {
        default: ["Input", "Select", "InputNumber", "DatePicker", "DatePickerRange", "Checkbox", "Switch"]
      },
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "TablePro",
      source: "system",
      name: "\u4E1A\u52A1\u8868\u683C",
      groupName: "Scene",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "ChartPro",
      source: "system",
      name: "\u4E1A\u52A1\u56FE\u8868",
      groupName: "Scene",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "PageContainer",
      source: "system",
      name: "Page\u5BB9\u5668",
      groupName: "Scene",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "TabPanelPage",
      source: "system",
      name: "TabPanel\u5BB9\u5668",
      groupName: "Scene",
      sort: 4,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "CardPro",
      source: "system",
      name: "Card\u5BB9\u5668",
      groupName: "Scene",
      sort: 5,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 容器组件
    {
      id: genId("cc"),
      type: "Form",
      source: "system",
      name: "Form\u5BB9\u5668",
      groupName: "Layouts",
      sort: 0,
      disabled: false,
      childTypes: {
        default: [
          "Input",
          "Select",
          "InputNumber",
          "DatePicker",
          "DatePickerRange",
          "Checkbox",
          "Switch",
          "Radio",
          "TextArea",
          "TimePicker",
          "TimePickerRange",
          "Segmented",
          "Cascader",
          "Slider",
          "TreeSelect",
          "Upload"
        ]
      },
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Flex",
      source: "system",
      name: "Flex\u5BB9\u5668",
      groupName: "Layouts",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Grid",
      source: "system",
      name: "Grid\u5BB9\u5668",
      groupName: "Layouts",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Div",
      source: "system",
      name: "Div\u5BB9\u5668",
      groupName: "Layouts",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 表单组件
    {
      id: genId("cc"),
      type: "Input",
      source: "system",
      name: "\u6587\u672C\u6846",
      groupName: "Form",
      sort: 0,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "InputNumber",
      source: "system",
      name: "\u6570\u5B57\u6846",
      groupName: "Form",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Select",
      source: "system",
      name: "\u4E0B\u62C9\u6846",
      groupName: "Form",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "DatePicker",
      source: "system",
      name: "\u65E5\u671F",
      groupName: "Form",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "DatePickerRange",
      source: "system",
      name: "\u65E5\u671F\u8303\u56F4",
      groupName: "Form",
      sort: 4,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Radio",
      source: "system",
      name: "\u5355\u9009\u6846",
      groupName: "Form",
      sort: 5,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "CheckBox",
      source: "system",
      name: "\u591A\u9009\u6846",
      groupName: "Form",
      sort: 6,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Switch",
      source: "system",
      name: "\u5F00\u5173",
      groupName: "Form",
      sort: 7,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "TextArea",
      source: "system",
      name: "\u591A\u884C\u6587\u672C\u6846",
      groupName: "Form",
      sort: 8,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 布局组件
    {
      id: genId("cc"),
      type: "Space",
      source: "system",
      name: "\u95F4\u8DDD",
      groupName: "LayoutComp",
      sort: 0,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Divider",
      source: "system",
      name: "\u5206\u5272\u7EBF",
      groupName: "LayoutComp",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Row",
      source: "system",
      name: "\u884C\u7EC4\u4EF6",
      groupName: "LayoutComp",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Col",
      source: "system",
      name: "\u5217\u7EC4\u4EF6",
      groupName: "LayoutComp",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 图表组件
    {
      id: genId("cc"),
      type: "PieChart",
      source: "system",
      name: "\u997C\u56FE",
      groupName: "Charts",
      sort: 0,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "LineChart",
      source: "system",
      name: "\u6298\u7EBF\u56FE",
      groupName: "Charts",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "ColumnChart",
      source: "system",
      name: "\u67F1\u72B6\u56FE",
      groupName: "Charts",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "BarChart",
      source: "system",
      name: "\u6761\u5F62\u56FE",
      groupName: "Charts",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "TinyLine",
      source: "system",
      name: "\u8FF7\u4F60\u6298\u7EBF\u56FE",
      groupName: "Charts",
      sort: 4,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "TinyColumn",
      source: "system",
      name: "\u8FF7\u4F60\u67F1\u5F62\u56FE",
      groupName: "Charts",
      sort: 5,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Progress",
      source: "system",
      name: "\u8FDB\u5EA6\u6761",
      groupName: "Charts",
      sort: 6,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "RingProgress",
      source: "system",
      name: "\u8FDB\u5EA6\u73AF\u56FE",
      groupName: "Charts",
      sort: 7,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 功能组件
    {
      id: genId("cc"),
      type: "Tabs",
      source: "system",
      name: "\u6807\u7B7E\u9875",
      groupName: "Functional",
      sort: 0,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Button",
      source: "system",
      name: "\u6309\u94AE",
      groupName: "Functional",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    // 基础组件
    {
      id: genId("cc"),
      type: "Image",
      source: "system",
      name: "\u56FE\u7247",
      groupName: "BasicComp",
      sort: 0,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Title",
      source: "system",
      name: "\u6807\u9898",
      groupName: "BasicComp",
      sort: 1,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Text",
      source: "system",
      name: "\u6587\u672C",
      groupName: "BasicComp",
      sort: 2,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    },
    {
      id: genId("cc"),
      type: "Link",
      source: "system",
      name: "\u8D85\u94FE\u63A5",
      groupName: "BasicComp",
      sort: 3,
      disabled: false,
      childTypes: null,
      createdAt: t5,
      updatedAt: t5
    }
  ];
  await writeTable("componentConfigs", componentConfigs);
  const logs = [];
  await writeTable("logs", logs);
}

const seedData$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  seedData: seedData
});

var _a;
const REFRESH_TTL = Number(process.env.MOCK_REFRESH_TTL) || 7 * 24 * 60 * 60;
const GRACE_MS = Number((_a = process.env.MOCK_REFRESH_GRACE_MS) != null ? _a : 3e4);
const EMPTY$1 = { epochs: {}, revokedFamilies: {}, records: [] };
let queue$1 = Promise.resolve();
function serial$1(task) {
  const run = queue$1.then(task, task);
  queue$1 = run.catch(() => void 0);
  return run;
}
function newRt() {
  return randomBytes(32).toString("base64url");
}
async function readStore$1() {
  const raw = await readObject("refresh", EMPTY$1);
  return {
    epochs: raw.epochs || {},
    revokedFamilies: raw.revokedFamilies || {},
    records: raw.records || []
  };
}
function prune(store) {
  const nowMs = Date.now();
  store.records = store.records.filter((record) => record.expireAt > nowMs);
  for (const [familyId, revokedAt] of Object.entries(store.revokedFamilies)) {
    if (nowMs - revokedAt > REFRESH_TTL * 1e3) delete store.revokedFamilies[familyId];
  }
}
async function getEpoch(userId) {
  const store = await readStore$1();
  return store.epochs[userId] || 0;
}
async function bumpEpoch(userId) {
  return serial$1(async () => {
    const store = await readStore$1();
    store.epochs[userId] = (store.epochs[userId] || 0) + 1;
    await writeObject("refresh", store);
    return store.epochs[userId];
  });
}
async function issueSession(userId, username, jti) {
  return serial$1(async () => {
    const store = await readStore$1();
    prune(store);
    const nowMs = Date.now();
    const record = {
      rt: newRt(),
      userId,
      username,
      jti: genId("jti"),
      familyId: genId("fam"),
      epoch: store.epochs[userId] || 0,
      issuedAt: nowMs,
      expireAt: nowMs + REFRESH_TTL * 1e3,
      status: "active"
    };
    store.records.push(record);
    await writeObject("refresh", store);
    return { refreshToken: record.rt, jti: record.jti };
  });
}
async function resolveRefreshOwner(refreshToken) {
  if (!refreshToken) return null;
  const store = await readStore$1();
  const record = store.records.find((record2) => record2.rt === refreshToken && record2.expireAt > Date.now());
  if (!record || store.revokedFamilies[record.familyId]) return null;
  return { userId: record.userId, username: record.username };
}
async function rotateRefresh(refreshToken) {
  if (!refreshToken) return { ok: false, reason: "invalid" };
  return serial$1(async () => {
    const store = await readStore$1();
    prune(store);
    const record = store.records.find((record2) => record2.rt === refreshToken);
    if (!record) return { ok: false, reason: "invalid" };
    if (store.revokedFamilies[record.familyId]) return { ok: false, reason: "invalid" };
    if (record.epoch !== (store.epochs[record.userId] || 0)) return { ok: false, reason: "invalid" };
    if (record.status === "rotated") {
      const withinGrace = GRACE_MS > 0 && record.rotatedAt != null && Date.now() - record.rotatedAt <= GRACE_MS;
      const successor = withinGrace && record.successor ? store.records.find((successorRecord) => successorRecord.rt === record.successor) : void 0;
      if (successor && successor.status === "active") {
        return { ok: true, refreshToken: successor.rt, record: successor, grace: true };
      }
      store.revokedFamilies[record.familyId] = Date.now();
      await writeObject("refresh", store);
      return { ok: false, reason: "reuse" };
    }
    const next = { ...record, rt: newRt(), issuedAt: Date.now(), status: "active" };
    record.status = "rotated";
    record.rotatedAt = Date.now();
    record.successor = next.rt;
    store.records.push(next);
    await writeObject("refresh", store);
    return { ok: true, refreshToken: next.rt, record: next, grace: false };
  });
}

const TICKET_TTL = Number(process.env.MOCK_TICKET_TTL) || 60;
const EMPTY = { records: [] };
let queue = Promise.resolve();
function serial(task) {
  const run = queue.then(task, task);
  queue = run.catch(() => void 0);
  return run;
}
async function readStore() {
  const raw = await readObject("ticket", EMPTY);
  return { records: raw.records || [] };
}
function newTicket() {
  return randomBytes(32).toString("base64url");
}
async function issueTicket(userId, username, target, jti) {
  const epoch = await getEpoch(userId);
  return serial(async () => {
    const store = await readStore();
    const nowMs = Date.now();
    const record = {
      ticket: newTicket(),
      userId,
      username,
      target,
      jti,
      epoch,
      expireAt: nowMs + TICKET_TTL * 1e3
    };
    store.records = store.records.filter((record2) => record2.expireAt > nowMs);
    store.records.push(record);
    await writeObject("ticket", store);
    return { ticket: record.ticket, expiresIn: TICKET_TTL };
  });
}
async function takeTicket(ticket) {
  if (!ticket) return null;
  return serial(async () => {
    const store = await readStore();
    const nowMs = Date.now();
    const before = store.records.length;
    const index = store.records.findIndex((record2) => record2.ticket === ticket);
    const record = index >= 0 ? store.records.splice(index, 1)[0] : null;
    store.records = store.records.filter((record2) => record2.expireAt > nowMs);
    if (record || store.records.length !== before) await writeObject("ticket", store);
    if (!record || record.expireAt <= nowMs) return null;
    if (record.epoch !== await getEpoch(record.userId)) return null;
    return record;
  });
}

const exchange_post = defineEventHandler(async (event) => {
  const body = await readBody(event) || {};
  const record = await takeTicket(String(body.ticket || ""));
  if (!record) return fail("\u7968\u636E\u65E0\u6548\u6216\u5DF2\u8FC7\u671F", 1002);
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === record.userId);
  if (!user) return fail("\u7968\u636E\u65E0\u6548\u6216\u5DF2\u8FC7\u671F", 1002);
  if (user.status === 0) return fail("\u8D26\u53F7\u5DF2\u88AB\u7981\u7528");
  const session = await issueSession(user.id, user.username);
  return ok({
    token: signToken(user.username, session.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: session.refreshToken,
    user: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds }
  });
});

const exchange_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: exchange_post
});

const MAX_LOGS = 500;
async function writeLog(data) {
  try {
    const logs = await readTable("logs");
    logs.unshift({ ...data, id: genId("log"), createdAt: now() });
    if (logs.length > MAX_LOGS) logs.length = MAX_LOGS;
    await writeTable("logs", logs);
  } catch {
  }
}

const login_post = defineEventHandler(async (event) => {
  const body = await readBody(event) || {};
  const users = await readTable("users");
  await readTable("roles");
  const user = users.find((user2) => user2.username === body.username && user2.password === body.password);
  if (!user) return fail("\u8D26\u53F7\u6216\u5BC6\u7801\u9519\u8BEF");
  if (user.status === 0) return fail("\u8D26\u53F7\u5DF2\u88AB\u7981\u7528");
  const session = await issueSession(user.id, user.username);
  await writeLog({
    operator: user.username,
    action: "LOGIN",
    actionLabel: "\u767B\u5F55",
    targetType: "auth",
    targetId: user.id,
    detail: user.username
  });
  return ok({
    token: signToken(user.username, session.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: session.refreshToken,
    user: { id: user.id, username: user.username, nickname: user.nickname, roleIds: user.roleIds }
  });
});

const login_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: login_post
});

const logout_post = defineEventHandler(async (event) => {
  let body = {};
  try {
    body = await readBody(event) || {};
  } catch {
    body = {};
  }
  const owner = await resolveRefreshOwner(String(body.refreshToken || ""));
  if (owner) {
    await bumpEpoch(owner.userId);
    return ok(null);
  }
  const auth = getHeader(event, "authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const found = await getUserByToken(token);
  if (found) {
    await bumpEpoch(found.user.id);
    return ok(null);
  }
  return fail("\u767B\u5F55\u5DF2\u5931\u6548", 1002);
});

const logout_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: logout_post
});

const refresh_post = defineEventHandler(async (event) => {
  const body = await readBody(event) || {};
  const result = await rotateRefresh(String(body.refreshToken || ""));
  if (!result.ok) return fail("\u767B\u5F55\u5DF2\u5931\u6548", 1002);
  return ok({
    token: signToken(result.record.username, result.record.jti, accessTtlSeconds()),
    expiresIn: accessTtlSeconds(),
    refreshToken: result.refreshToken
  });
});

const refresh_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: refresh_post
});

const ticket_post = defineEventHandler(async (event) => {
  const body = await readBody(event) || {};
  const target = body.target;
  if (target !== "editor" && target !== "renderer") return fail("\u53C2\u6570\u9519\u8BEF", 1001);
  const auth = getHeader(event, "authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const found = await getUserByToken(token);
  if (!found) return fail("\u767B\u5F55\u5DF2\u5931\u6548", 1002);
  const { ticket, expiresIn } = await issueTicket(found.user.id, found.user.username, target, found.jti);
  await writeLog({
    operator: found.user.username,
    action: "ISSUE_TICKET",
    actionLabel: "\u7B7E\u53D1\u7968\u636E",
    targetType: "auth",
    targetId: found.user.id,
    detail: `target=${target}`
  });
  return ok({ ticket, expiresIn });
});

const ticket_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: ticket_post
});

const user_get = defineEventHandler(async (event) => {
  const auth = getHeader(event, "authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const found = await getUserByToken(token);
  if (!found) return fail("\u767B\u5F55\u5DF2\u5931\u6548", 1002);
  return ok({ user: found.userInfo, permissions: found.permissions });
});

const user_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: user_get
});

const _id_$m = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id");
  const list = await readTable("componentConfigs");
  const index = list.findIndex((componentConfig) => componentConfig.id === id);
  if (index === -1) return fail("\u7EC4\u4EF6\u914D\u7F6E\u4E0D\u5B58\u5728");
  const oldItem = { ...list[index] };
  if (event.method === "GET") {
    return ok(oldItem);
  }
  if (event.method === "PUT") {
    const body = await readBody(event);
    list[index] = {
      ...list[index],
      ...body,
      id: oldItem.id,
      type: oldItem.type,
      updatedAt: now()
    };
    await writeTable("componentConfigs", list);
    await writeLog({
      operator: "admin",
      action: "UPDATE_CC",
      actionLabel: "\u66F4\u65B0\u7EC4\u4EF6\u914D\u7F6E",
      targetType: "componentConfigs",
      targetId: id,
      detail: list[index].type
    });
    return ok(list[index]);
  }
  if (event.method === "DELETE") {
    list.splice(index, 1);
    await writeTable("componentConfigs", list);
    await writeLog({
      operator: "admin",
      action: "DELETE_CC",
      actionLabel: "\u5220\u9664\u7EC4\u4EF6\u914D\u7F6E",
      targetType: "componentConfigs",
      targetId: id,
      detail: oldItem.type
    });
    return ok({ deleted: true });
  }
});

const _id_$n = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$m
});

const index$q = defineEventHandler(async (event) => {
  var _a, _b, _c;
  if (event.method === "GET") {
    const query = getQuery$1(event);
    const list = await readTable("componentConfigs");
    const source = query.source;
    const groupName = query.groupName;
    const disabled = query.disabled;
    let filtered = list;
    if (source) filtered = filtered.filter((componentConfig) => componentConfig.source === source);
    if (groupName) filtered = filtered.filter((componentConfig) => componentConfig.groupName === groupName);
    if (disabled === "true") filtered = filtered.filter((componentConfig) => componentConfig.disabled);
    else if (disabled === "false") filtered = filtered.filter((componentConfig) => !componentConfig.disabled);
    filtered.sort((left, right) => {
      if (left.groupName !== right.groupName) return (left.groupName || "").localeCompare(right.groupName || "");
      return left.sort - right.sort;
    });
    return ok(filtered);
  }
  if (event.method === "POST") {
    const body = await readBody(event);
    if (!body.type) return fail("type \u4E0D\u80FD\u4E3A\u7A7A");
    const list = await readTable("componentConfigs");
    if (list.some((componentConfig) => componentConfig.type === body.type)) return fail("\u8BE5 type \u5DF2\u5B58\u5728");
    const item = {
      id: genId("cc"),
      type: body.type,
      source: body.source || "custom",
      name: body.name || body.type,
      groupName: body.groupName || "",
      sort: (_a = body.sort) != null ? _a : list.length,
      disabled: (_b = body.disabled) != null ? _b : false,
      childTypes: (_c = body.childTypes) != null ? _c : null,
      remoteUrl: body.remoteUrl,
      remoteCssUrl: body.remoteCssUrl,
      override: body.override,
      createdAt: now(),
      updatedAt: now()
    };
    list.push(item);
    await writeTable("componentConfigs", list);
    await writeLog({
      operator: "admin",
      action: "CREATE",
      actionLabel: "\u65B0\u589E\u7EC4\u4EF6\u914D\u7F6E",
      targetType: "componentConfigs",
      targetId: item.id,
      detail: `\u65B0\u589E ${item.source} \u7EC4\u4EF6\u914D\u7F6E\uFF1A${item.type}`
    });
    return ok(item);
  }
});

const index$r = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$q
});

const TRANSITIONS = {
  draft: ["published", "deprecated"],
  published: ["offline", "deprecated"],
  offline: ["published", "deprecated"],
  deprecated: []
};
const TRANSITION_LOG = {
  "draft\u2192published": ["PUBLISH_COMPONENT", "\u53D1\u5E03\u7EC4\u5408\u7EC4\u4EF6"],
  "offline\u2192published": ["PUBLISH_COMPONENT", "\u53D1\u5E03\u7EC4\u5408\u7EC4\u4EF6"],
  "published\u2192offline": ["OFFLINE_COMPONENT", "\u4E0B\u7EBF\u7EC4\u5408\u7EC4\u4EF6"],
  "published\u2192deprecated": ["DEPRECATE_COMPONENT", "\u5E9F\u5F03\u7EC4\u5408\u7EC4\u4EF6"],
  "offline\u2192deprecated": ["DEPRECATE_COMPONENT", "\u5E9F\u5F03\u7EC4\u5408\u7EC4\u4EF6"]
};
const _id_$k = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const components = await readTable("components");
  const index = components.findIndex((component) => component.id === id);
  if (index === -1) return fail("\u7EC4\u5408\u7EC4\u4EF6\u4E0D\u5B58\u5728", 404);
  const current = components[index];
  const method = event.method;
  if (method === "GET") {
    return ok(current);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const operator = body.operator || "admin";
    if (body.code && body.code !== current.code && components.some((component) => component.code === body.code)) {
      return fail("\u7EC4\u4EF6\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const updated = { ...current };
    if (body.code) updated.code = body.code;
    if (body.name) updated.name = body.name;
    if (body.description !== void 0) updated.description = body.description;
    if (body.visibility) updated.visibility = body.visibility;
    if (body.content) updated.content = body.content;
    let statusChanged = false;
    if (body.status && body.status !== current.status) {
      if (!TRANSITIONS[current.status].includes(body.status)) {
        return fail(`\u4E0D\u5141\u8BB8\u4ECE ${current.status} \u8FC1\u79FB\u5230 ${body.status}`);
      }
      updated.status = body.status;
      statusChanged = true;
      if (body.status === "published") updated.version = (current.version || 1) + 1;
    }
    updated.updatedAt = now();
    components[index] = updated;
    await writeTable("components", components);
    let action = "UPDATE_COMPONENT";
    let actionLabel = "\u66F4\u65B0\u7EC4\u5408\u7EC4\u4EF6";
    if (statusChanged) {
      const pair = TRANSITION_LOG[`${current.status}\u2192${updated.status}`];
      if (pair) {
        [action, actionLabel] = pair;
      }
    }
    await writeLog({ operator, action, actionLabel, targetType: "component", targetId: id, detail: updated.name });
    return ok(updated);
  }
  if (method === "DELETE") {
    if (current.status === "published") return fail("\u5DF2\u53D1\u5E03\u7EC4\u4EF6\u4E0D\u53EF\u5220\u9664\uFF0C\u8BF7\u5148\u4E0B\u7EBF");
    const body = await readBody(event).catch(() => ({}));
    const [removed] = components.splice(index, 1);
    await writeTable("components", components);
    await writeLog({
      operator: body.operator || "admin",
      action: "DELETE_COMPONENT",
      actionLabel: "\u5220\u9664\u7EC4\u5408\u7EC4\u4EF6",
      targetType: "component",
      targetId: id,
      detail: removed.name
    });
    return ok(null);
  }
  return ok(null);
});

const _id_$l = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$k
});

const index$o = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("components");
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (component) => component.name.includes(keyword) || component.code.includes(keyword) || (component.description || "").includes(keyword)
      );
    }
    if (query.moduleId) list = list.filter((component) => component.moduleId === query.moduleId);
    if (query.status) list = list.filter((component) => component.status === query.status);
    if (query.visibility) list = list.filter((component) => component.visibility === query.visibility);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    const rows = list.slice(start, start + pageSize);
    if (query.includeContent !== "1") rows.forEach((component) => delete component.content);
    return ok({ list: rows, total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.code || !body.name || !body.moduleId) return fail("\u7F3A\u5C11 code\u3001name \u6216 moduleId");
    if (!body.content) return fail("\u7F3A\u5C11 content\uFF08\u7EC4\u5408\u7EC4\u4EF6\u5185\u5BB9\uFF09");
    const components = await readTable("components");
    if (components.some((component2) => component2.code === body.code)) return fail("\u7EC4\u4EF6\u7F16\u7801\u5DF2\u5B58\u5728");
    const { operator, ...rest } = body;
    const timestamp = now();
    const component = {
      id: genId("comp"),
      ...rest,
      code: rest.code,
      name: rest.name,
      moduleId: rest.moduleId,
      status: "draft",
      visibility: rest.visibility || "module",
      version: 1,
      author: operator || "admin",
      description: rest.description || "",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    components.push(component);
    await writeTable("components", components);
    await writeLog({
      operator: operator || "admin",
      action: "CREATE_COMPONENT",
      actionLabel: "\u521B\u5EFA\u7EC4\u5408\u7EC4\u4EF6",
      targetType: "component",
      targetId: component.id,
      detail: component.name
    });
    return ok(component);
  }
  return ok(null);
});

const index$p = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$o
});

const stats_get = defineEventHandler(async (event) => {
  var _a;
  const query = getQuery$1(event);
  const [pages, users, templates, visits] = await Promise.all([
    readTable("pages"),
    readTable("users"),
    readTable("templates"),
    readTable("visits")
  ]);
  const days = Number(query.days || 7);
  const startIndex = Math.max(0, visits.length - days);
  const recentVisits = visits.slice(startIndex);
  const today = ((_a = visits[visits.length - 1]) == null ? void 0 : _a.visits) || 0;
  const stats = {
    totalPages: pages.filter((page) => !page.deletedAt).length,
    publishedPages: pages.filter((page) => page.status === "published" && !page.deletedAt).length,
    offlinePages: pages.filter((page) => page.status === "offline" && !page.deletedAt).length,
    draftPages: pages.filter((page) => page.status === "draft" && !page.deletedAt).length,
    totalUsers: users.length,
    totalTemplates: templates.length,
    totalVisits: recentVisits.reduce((sum, visit) => sum + visit.visits, 0),
    todayVisits: today
  };
  return ok(stats);
});

const stats_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: stats_get
});

const trend_get = defineEventHandler(async (event) => {
  const query = getQuery$1(event);
  const days = Math.min(Number(query.days || 30), 90);
  const visits = await readTable("visits");
  return ok(visits.slice(-days));
});

const trend_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: trend_get
});

const visit_post = defineEventHandler(async (event) => {
  const visits = await readTable("visits");
  const date = dateOf(/* @__PURE__ */ new Date());
  const today = visits.find((visit) => visit.date === date);
  if (today) today.visits += 1;
  else visits.push({ date, visits: 1 });
  await writeTable("visits", visits);
  return ok(null);
});

const visit_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: visit_post
});

const _id_$i = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const dataSources = await readTable("dataSources");
  const index = dataSources.findIndex((dataSource) => dataSource.id === id);
  if (index === -1) return fail("\u6570\u636E\u6E90\u4E0D\u5B58\u5728", 404);
  const method = event.method;
  if (method === "GET") {
    return ok(dataSources[index]);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const current = dataSources[index];
    if (body.code && body.code !== current.code && dataSources.some((dataSource) => dataSource.code === body.code)) {
      return fail("\u6570\u636E\u6E90\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const updated = {
      ...current,
      ...body,
      id: current.id,
      code: body.code || current.code,
      moduleId: body.moduleId || current.moduleId,
      updatedAt: now()
    };
    dataSources[index] = updated;
    await writeTable("dataSources", dataSources);
    await writeLog({
      operator: body.operator || "admin",
      action: "UPDATE_DATASOURCE",
      actionLabel: "\u66F4\u65B0\u6570\u636E\u6E90",
      targetType: "datasource",
      targetId: id,
      detail: updated.name
    });
    return ok(updated);
  }
  if (method === "DELETE") {
    const [removed] = dataSources.splice(index, 1);
    await writeTable("dataSources", dataSources);
    await writeLog({
      operator: "admin",
      action: "DELETE_DATASOURCE",
      actionLabel: "\u5220\u9664\u6570\u636E\u6E90",
      targetType: "datasource",
      targetId: id,
      detail: removed.name
    });
    return ok(null);
  }
  return ok(null);
});

const _id_$j = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$i
});

const index$m = defineEventHandler(async (event) => {
  var _a;
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("dataSources");
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (dataSource) => dataSource.name.includes(keyword) || dataSource.code.includes(keyword) || (dataSource.description || "").includes(keyword)
      );
    }
    if (query.moduleId) list = list.filter((dataSource) => dataSource.moduleId === query.moduleId);
    if (query.status) list = list.filter((dataSource) => dataSource.status === query.status);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.code || !body.name || !body.moduleId) return fail("\u7F3A\u5C11 code\u3001name \u6216 moduleId");
    const dataSources = await readTable("dataSources");
    if (dataSources.some((dataSource2) => dataSource2.code === body.code)) return fail("\u6570\u636E\u6E90\u7F16\u7801\u5DF2\u5B58\u5728");
    const { operator, ...rest } = body;
    const timestamp = now();
    const dataSource = {
      id: genId("ds"),
      ...rest,
      code: rest.code,
      name: rest.name,
      moduleId: rest.moduleId,
      sourceType: rest.sourceType || "api",
      autoLoad: (_a = rest.autoLoad) != null ? _a : false,
      status: rest.status || "enabled",
      description: rest.description || "",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    dataSources.push(dataSource);
    await writeTable("dataSources", dataSources);
    await writeLog({
      operator: body.operator || "admin",
      action: "CREATE_DATASOURCE",
      actionLabel: "\u521B\u5EFA\u6570\u636E\u6E90",
      targetType: "datasource",
      targetId: dataSource.id,
      detail: dataSource.name
    });
    return ok(dataSource);
  }
  return ok(null);
});

const index$n = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$m
});

const demo_get = defineEventHandler(async () => {
  return ok(JSON.parse(JSON.stringify(pageData)));
});

const demo_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: demo_get
});

const _id_$g = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const dicts = await readTable("dicts");
  const index = dicts.findIndex((dict) => dict.id === id);
  if (index === -1) return fail("\u5B57\u5178\u4E0D\u5B58\u5728", 404);
  const method = event.method;
  if (method === "GET") {
    return ok(dicts[index]);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const current = dicts[index];
    if (body.dictType && body.dictType !== current.dictType && dicts.some((dict) => dict.dictType === body.dictType)) {
      return fail("\u5B57\u5178\u7C7B\u578B\u5DF2\u5B58\u5728");
    }
    const updated = {
      ...current,
      ...body,
      id: current.id,
      dictType: body.dictType || current.dictType,
      updatedAt: now()
    };
    dicts[index] = updated;
    await writeTable("dicts", dicts);
    await writeLog({ operator: body.operator || "admin", action: "UPDATE_DICT", actionLabel: "\u66F4\u65B0\u5B57\u5178", targetType: "dict", targetId: id, detail: updated.dictTypeName });
    return ok(updated);
  }
  if (method === "DELETE") {
    const [removed] = dicts.splice(index, 1);
    await writeTable("dicts", dicts);
    await writeLog({ operator: "admin", action: "DELETE_DICT", actionLabel: "\u5220\u9664\u5B57\u5178", targetType: "dict", targetId: id, detail: removed.dictTypeName });
    return ok(null);
  }
  return ok(null);
});

const _id_$h = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$g
});

const index$k = defineEventHandler(async (event) => {
  var _a;
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("dicts");
    if (query.dictType) {
      const dict = list.find((item) => item.dictType === query.dictType);
      return ok({ list: dict ? [dict] : [], total: dict ? 1 : 0 });
    }
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (dict) => dict.dictType.includes(keyword) || dict.dictTypeName.includes(keyword) || (dict.remark || "").includes(keyword)
      );
    }
    if (query.moduleId && query.moduleId !== "all") {
      list = list.filter((dict) => !dict.moduleId || dict.moduleId === query.moduleId);
    }
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.dictType || !body.dictTypeName) return fail("\u7F3A\u5C11 dictType \u6216 dictTypeName");
    const dicts = await readTable("dicts");
    if (dicts.some((dict2) => dict2.dictType === body.dictType)) return fail("\u5B57\u5178\u7C7B\u578B\u5DF2\u5B58\u5728");
    const timestamp = now();
    const dict = {
      id: genId("dict"),
      dictType: body.dictType,
      dictTypeName: body.dictTypeName,
      moduleId: (_a = body.moduleId) != null ? _a : null,
      items: body.items || [],
      remark: body.remark || "",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    dicts.push(dict);
    await writeTable("dicts", dicts);
    await writeLog({ operator: body.operator || "admin", action: "CREATE_DICT", actionLabel: "\u521B\u5EFA\u5B57\u5178", targetType: "dict", targetId: dict.id, detail: dict.dictTypeName });
    return ok(dict);
  }
  return ok(null);
});

const index$l = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$k
});

const index$i = defineEventHandler(async (event) => {
  const query = getQuery$1(event);
  let list = await readTable("logs");
  if (query.keyword) {
    const keyword = query.keyword.trim();
    list = list.filter((log) => {
      var _a;
      return log.operator.includes(keyword) || ((_a = log.detail) == null ? void 0 : _a.includes(keyword)) || log.actionLabel.includes(keyword);
    });
  }
  if (query.action) list = list.filter((log) => log.action === query.action);
  list = list.slice().sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  const total = list.length;
  const page = Number(query.page || 1);
  const pageSize = Number(query.pageSize || 10);
  const start = (page - 1) * pageSize;
  return ok({ list: list.slice(start, start + pageSize), total });
});

const index$j = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$i
});

const _id_$e = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const menus = await readTable("menus");
  const index = menus.findIndex((menu) => menu.id === id);
  if (index === -1) return fail("\u83DC\u5355\u4E0D\u5B58\u5728", 404);
  const method = event.method;
  if (method === "GET") {
    return ok(menus[index]);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const current = menus[index];
    if (body.code && body.code !== current.code && menus.some((menu) => menu.code === body.code)) {
      return fail("\u83DC\u5355\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    if (body.parentId === id) return fail("\u4E0D\u80FD\u5C06\u83DC\u5355\u8BBE\u4E3A\u81EA\u5DF1\u7684\u5B50\u7EA7");
    const updated = {
      ...current,
      ...body,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: now()
    };
    menus[index] = updated;
    await writeTable("menus", menus);
    await writeLog({ operator: "admin", action: "UPDATE_MENU", actionLabel: "\u66F4\u65B0\u83DC\u5355", targetType: "menu", targetId: id, detail: updated.label });
    return ok(updated);
  }
  if (method === "DELETE") {
    const children = menus.filter((menu) => menu.parentId === id);
    if (children.length > 0) return fail("\u8BF7\u5148\u5220\u9664\u5B50\u83DC\u5355");
    const [removed] = menus.splice(index, 1);
    await writeTable("menus", menus);
    await writeLog({ operator: "admin", action: "DELETE_MENU", actionLabel: "\u5220\u9664\u83DC\u5355", targetType: "menu", targetId: id, detail: removed.label });
    return ok(null);
  }
  return ok(null);
});

const _id_$f = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$e
});

const delete_post$4 = defineEventHandler(async (event) => {
  const body = await readBody(event);
  const menus = await readTable("menus");
  const menu = menus.find((menu2) => menu2.id === body.id);
  if (!menu) return fail("\u83DC\u5355\u4E0D\u5B58\u5728");
  if (menus.some((menu2) => menu2.parentId === body.id && !menu2.deletedAt)) {
    return fail("\u8BF7\u5148\u5220\u9664\u5B50\u83DC\u5355");
  }
  menu.deletedAt = now();
  menu.updatedAt = now();
  await writeTable("menus", menus);
  await writeLog({ operator: "admin", action: "DELETE_MENU", actionLabel: "\u5220\u9664\u83DC\u5355", targetType: "menu", targetId: body.id, detail: menu.label });
  return ok(null);
});

const delete_post$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: delete_post$4
});

const detail_get$4 = defineEventHandler(async (event) => {
  const query = getQuery$1(event);
  const menus = await readTable("menus");
  const menu = menus.find((menu2) => menu2.id === query.id && !menu2.deletedAt);
  if (!menu) return fail("\u83DC\u5355\u4E0D\u5B58\u5728");
  return ok(menu);
});

const detail_get$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: detail_get$4
});

const index_post$4 = defineEventHandler(async (event) => {
  var _a, _b;
  const body = await readBody(event);
  if (!body.code || !body.label) return fail("\u7F3A\u5C11 code \u6216 label");
  const menus = await readTable("menus");
  if (menus.some((menu2) => menu2.code === body.code)) return fail("\u83DC\u5355\u7F16\u7801\u5DF2\u5B58\u5728");
  const timestamp = now();
  const menu = {
    id: genId("m"),
    parentId: body.parentId || null,
    code: body.code,
    label: body.label,
    icon: body.icon,
    path: body.path,
    sort: (_a = body.sort) != null ? _a : 0,
    visible: (_b = body.visible) != null ? _b : true,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  menus.push(menu);
  await writeTable("menus", menus);
  await writeLog({ operator: "admin", action: "CREATE_MENU", actionLabel: "\u521B\u5EFA\u83DC\u5355", targetType: "menu", targetId: menu.id, detail: body.label });
  return ok(menu);
});

const index_post$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index_post$4
});

const index$g = defineEventHandler(async (event) => {
  var _a, _b;
  const method = event.method;
  if (method === "GET") {
    const menus = await readTable("menus");
    menus.sort((left, right) => left.sort - right.sort);
    return ok(menus);
  }
  if (method === "POST") {
    const body = await readBody(event);
    const menus = await readTable("menus");
    if (menus.some((menu2) => menu2.code === body.code)) return fail("\u83DC\u5355\u7F16\u7801\u5DF2\u5B58\u5728");
    const timestamp = now();
    const menu = {
      id: genId("m"),
      parentId: body.parentId || null,
      code: body.code,
      label: body.label,
      icon: body.icon,
      path: body.path,
      sort: (_a = body.sort) != null ? _a : 0,
      visible: (_b = body.visible) != null ? _b : true,
      createdAt: timestamp,
      updatedAt: timestamp
    };
    menus.push(menu);
    await writeTable("menus", menus);
    await writeLog({ operator: "admin", action: "CREATE_MENU", actionLabel: "\u521B\u5EFA\u83DC\u5355", targetType: "menu", targetId: menu.id, detail: body.label });
    return ok(menu);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const index$h = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$g
});

const list_post$4 = defineEventHandler(async (event) => {
  await readBody(event).catch(() => ({}));
  let menus = (await readTable("menus")).filter(
    (menu) => !menu.deletedAt
  );
  menus = menus.slice().sort((left, right) => left.sort - right.sort);
  return ok(menus);
});

const list_post$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: list_post$4
});

const update_post$4 = defineEventHandler(async (event) => {
  var _a, _b;
  const body = await readBody(event);
  const menus = await readTable("menus");
  const current = menus.find((menu) => menu.id === body.id && !menu.deletedAt);
  if (!current) return fail("\u83DC\u5355\u4E0D\u5B58\u5728");
  if (body.code && body.code !== current.code && menus.some((menu) => menu.code === body.code)) return fail("\u83DC\u5355\u7F16\u7801\u5DF2\u5B58\u5728");
  if (body.parentId === body.id) return fail("\u4E0D\u80FD\u5C06\u83DC\u5355\u8BBE\u4E3A\u81EA\u5DF1\u7684\u5B50\u7EA7");
  const updated = {
    ...current,
    ...body,
    id: current.id,
    parentId: body.parentId !== void 0 ? body.parentId : current.parentId,
    sort: (_a = body.sort) != null ? _a : current.sort,
    visible: (_b = body.visible) != null ? _b : current.visible,
    createdAt: current.createdAt,
    updatedAt: now()
  };
  const index = menus.findIndex((menu) => menu.id === body.id);
  menus[index] = updated;
  await writeTable("menus", menus);
  await writeLog({ operator: "admin", action: "UPDATE_MENU", actionLabel: "\u66F4\u65B0\u83DC\u5355", targetType: "menu", targetId: body.id, detail: updated.label });
  return ok(updated);
});

const update_post$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: update_post$4
});

const _id_$c = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const modules = await readTable("modules");
  const index = modules.findIndex((module) => module.id === id);
  if (index === -1) return fail("\u6A21\u5757\u4E0D\u5B58\u5728", 404);
  const method = event.method;
  if (method === "GET") {
    return ok(modules[index]);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const current = modules[index];
    if (body.code && body.code !== current.code && modules.some((module) => module.code === body.code)) {
      return fail("\u6A21\u5757\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const updated = {
      ...current,
      ...body,
      id: current.id,
      code: body.code || current.code,
      updatedAt: now()
    };
    modules[index] = updated;
    await writeTable("modules", modules);
    await writeLog({ operator: body.operator || "admin", action: "UPDATE_MODULE", actionLabel: "\u66F4\u65B0\u6A21\u5757", targetType: "module", targetId: id, detail: updated.name });
    return ok(updated);
  }
  if (method === "DELETE") {
    const [removed] = modules.splice(index, 1);
    await writeTable("modules", modules);
    await writeLog({ operator: "admin", action: "DELETE_MODULE", actionLabel: "\u5220\u9664\u6A21\u5757", targetType: "module", targetId: id, detail: removed.name });
    return ok(null);
  }
  return ok(null);
});

const _id_$d = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$c
});

const index$e = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("modules");
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (module) => module.name.includes(keyword) || module.code.includes(keyword) || (module.description || "").includes(keyword)
      );
    }
    if (query.status) list = list.filter((module) => module.status === query.status);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.code || !body.name) return fail("\u7F3A\u5C11 code \u6216 name");
    const modules = await readTable("modules");
    if (modules.some((module2) => module2.code === body.code)) return fail("\u6A21\u5757\u7F16\u7801\u5DF2\u5B58\u5728");
    const timestamp = now();
    const module = {
      id: genId("mod"),
      code: body.code,
      name: body.name,
      description: body.description || "",
      status: body.status || "enabled",
      leader: body.leader,
      icon: body.icon,
      envs: body.envs || {},
      styleSetIds: body.styleSetIds || [],
      defaultDictScopes: body.defaultDictScopes || [],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    modules.push(module);
    await writeTable("modules", modules);
    await writeLog({ operator: body.operator || "admin", action: "CREATE_MODULE", actionLabel: "\u521B\u5EFA\u6A21\u5757", targetType: "module", targetId: module.id, detail: module.name });
    return ok(module);
  }
  return ok(null);
});

const index$f = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$e
});

const _id_$a = defineEventHandler(async (event) => {
  const method = event.method;
  const id = getRouterParam(event, "id") || "";
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  if (method === "GET") {
    const schemas = await readTable("page_schemas");
    const row = schemas.find((row2) => row2.pageId === id);
    if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
    return ok(row.schema);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    if (!body.schema) return fail("\u7F3A\u5C11 schema");
    const schemas = await readTable("page_schemas");
    const row = schemas.find((row2) => row2.pageId === id);
    if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
    row.schema = body.schema;
    await writeTable("page_schemas", schemas);
    page.name = body.schema.pageName || page.name;
    page.updatedAt = now();
    await writeTable("pages", pages);
    await writeLog({ operator: body.operator || page.author, action: "SAVE_PAGE", actionLabel: "\u4FDD\u5B58\u9875\u9762", targetType: "page", targetId: id, detail: page.name });
    return ok(page);
  }
  if (method === "DELETE") {
    const query = getQuery$1(event);
    const body = await readBody(event).catch(() => ({}));
    const operator = body.operator || page.author;
    const permanent = query.permanent === "true" || query.permanent === "1";
    if (permanent) {
      await writeTable("pages", pages.filter((page2) => page2.id !== id));
      await writeTable(
        "page_schemas",
        (await readTable("page_schemas")).filter((row) => row.pageId !== id)
      );
      await writeTable(
        "page_versions",
        (await readTable("page_versions")).filter((version) => version.pageId !== id)
      );
      await writeLog({ operator, action: "HARD_DELETE_PAGE", actionLabel: "\u5F7B\u5E95\u5220\u9664\u9875\u9762", targetType: "page", targetId: id, detail: page.name });
    } else {
      page.deletedAt = now();
      await writeTable("pages", pages);
      await writeLog({ operator, action: "DELETE_PAGE", actionLabel: "\u5220\u9664\u9875\u9762", targetType: "page", targetId: id, detail: page.name });
    }
    return ok(null);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const _id_$b = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$a
});

const copy_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event) || {};
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  const schemas = await readTable("page_schemas");
  const row = schemas.find((row2) => row2.pageId === id);
  if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
  const newId = genId("pg");
  const timestamp = now();
  const copy = {
    ...JSON.parse(JSON.stringify(page)),
    id: newId,
    name: `${page.name} \u526F\u672C`,
    description: page.description,
    status: "draft",
    version: 1,
    author: body.operator || page.author,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  pages.push(copy);
  await writeTable("pages", pages);
  const newSchema = JSON.parse(JSON.stringify(row.schema));
  newSchema.pageId = newId;
  newSchema.pageName = copy.name;
  const newSchemas = await readTable("page_schemas");
  newSchemas.push({ pageId: newId, schema: newSchema });
  await writeTable("page_schemas", newSchemas);
  await writeLog({ operator: body.operator || page.author, action: "COPY_PAGE", actionLabel: "\u590D\u5236\u9875\u9762", targetType: "page", targetId: newId, detail: `${page.name} \u2192 ${copy.name}` });
  return ok(copy);
});

const copy_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: copy_post
});

const module_post = defineEventHandler(async (event) => {
  var _a;
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event);
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  const moduleId = (_a = body.moduleId) != null ? _a : null;
  page.moduleId = moduleId;
  page.updatedAt = now();
  await writeTable("pages", pages);
  const schemas = await readTable("page_schemas");
  const row = schemas.find((row2) => row2.pageId === id);
  if (row) {
    row.schema.moduleId = moduleId;
    await writeTable("page_schemas", schemas);
  }
  await writeLog({
    operator: body.operator || page.author,
    action: "UPDATE_PAGE_MODULE",
    actionLabel: "\u8BBE\u7F6E\u9875\u9762\u6A21\u5757",
    targetType: "page",
    targetId: id,
    detail: moduleId || "\u672A\u5173\u8054"
  });
  return ok(page);
});

const module_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: module_post
});

const offline_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event) || {};
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  page.status = "offline";
  page.updatedAt = now();
  await writeTable("pages", pages);
  await writeLog({ operator: body.operator || page.author, action: "OFFLINE_PAGE", actionLabel: "\u4E0B\u7EBF\u9875\u9762", targetType: "page", targetId: id, detail: page.name });
  return ok(page);
});

const offline_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: offline_post
});

const publish_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event) || {};
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  const schemas = await readTable("page_schemas");
  const row = schemas.find((row2) => row2.pageId === id);
  if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
  page.version += 1;
  page.status = "published";
  page.deletedAt = null;
  page.updatedAt = now();
  await writeTable("pages", pages);
  const versions = await readTable("page_versions");
  versions.push({
    id: genId("ver"),
    pageId: id,
    version: page.version,
    operator: body.operator || page.author,
    remark: body.remark || `\u53D1\u5E03 v${page.version}`,
    createdAt: now(),
    schema: JSON.parse(JSON.stringify(row.schema))
  });
  await writeTable("page_versions", versions);
  await writeLog({ operator: body.operator || page.author, action: "PUBLISH_PAGE", actionLabel: "\u53D1\u5E03\u9875\u9762", targetType: "page", targetId: id, detail: `${page.name} v${page.version}` });
  return ok(page);
});

const publish_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: publish_post
});

const restore_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event) || {};
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  page.deletedAt = null;
  page.updatedAt = now();
  await writeTable("pages", pages);
  await writeLog({ operator: body.operator || page.author, action: "RESTORE_PAGE", actionLabel: "\u6062\u590D\u9875\u9762", targetType: "page", targetId: id, detail: page.name });
  return ok(page);
});

const restore_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: restore_post
});

const rollback_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event);
  const pages = await readTable("pages");
  const page = pages.find((page2) => page2.id === id);
  if (!page) return fail("\u9875\u9762\u4E0D\u5B58\u5728");
  const versions = await readTable("page_versions");
  const target = versions.find((version) => version.pageId === id && version.version === Number(body.version));
  if (!target) return fail("\u7248\u672C\u4E0D\u5B58\u5728");
  const schemas = await readTable("page_schemas");
  const row = schemas.find((row2) => row2.pageId === id);
  if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
  row.schema = JSON.parse(JSON.stringify(target.schema));
  await writeTable("page_schemas", schemas);
  page.name = target.schema.pageName;
  page.status = "draft";
  page.updatedAt = now();
  await writeTable("pages", pages);
  await writeLog({ operator: body.operator || page.author, action: "ROLLBACK_PAGE", actionLabel: "\u56DE\u6EDA\u9875\u9762", targetType: "page", targetId: id, detail: `\u56DE\u6EDA\u5230 v${target.version}` });
  return ok(page);
});

const rollback_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: rollback_post
});

const template_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event);
  const schemas = await readTable("page_schemas");
  const row = schemas.find((row2) => row2.pageId === id);
  if (!row) return fail("\u9875\u9762\u6570\u636E\u4E0D\u5B58\u5728");
  const templateId = genId("tpl");
  const schema = JSON.parse(JSON.stringify(row.schema));
  schema.pageId = templateId;
  schema.pageName = body.name || row.schema.pageName;
  const template = {
    id: templateId,
    name: body.name || row.schema.pageName,
    description: body.description || "",
    preview_img: row.schema.preview_img || "",
    author: body.author || "admin",
    createdAt: now(),
    updatedAt: now(),
    schema
  };
  const templates = await readTable("templates");
  templates.push(template);
  await writeTable("templates", templates);
  await writeLog({ operator: body.author || "admin", action: "SAVE_AS_TEMPLATE", actionLabel: "\u53E6\u5B58\u4E3A\u6A21\u677F", targetType: "template", targetId: templateId, detail: template.name });
  return ok(template);
});

const template_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: template_post
});

const versions_get = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const versions = await readTable("page_versions");
  return ok(
    versions.filter((version) => version.pageId === id).sort((left, right) => right.version - left.version)
  );
});

const versions_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: versions_get
});

function emptySchema(pageId, pageName) {
  return {
    pageId,
    pageName,
    moduleId: null,
    preview_img: "",
    config: {
      props: { theme: "#0051fc", apiPrefix: "", env: "", timeout: void 0 },
      style: {},
      scopeCss: "",
      scopeStyle: {},
      events: [],
      api: { sourceType: "json", id: "", source: {}, sourceField: "" }
    },
    events: [],
    apis: {},
    variables: [],
    elements: [],
    elementsMap: {}
  };
}
const index$c = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    const all = await readTable("pages");
    let list = all;
    const deleted = query.deleted === "true" || query.deleted === "1";
    list = list.filter((page2) => deleted ? !!page2.deletedAt : !page2.deletedAt);
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter((page2) => page2.name.includes(keyword) || (page2.description || "").includes(keyword));
    }
    if (query.status) list = list.filter((page2) => page2.status === query.status);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    const pages = await readTable("pages");
    const timestamp = now();
    const pageId = genId("pg");
    const meta = {
      id: pageId,
      name: body.name,
      description: body.description || "",
      status: "draft",
      version: 1,
      author: body.author,
      preview_img: "",
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    };
    pages.push(meta);
    await writeTable("pages", pages);
    const schemas = await readTable("page_schemas");
    schemas.push({ pageId, schema: emptySchema(pageId, body.name) });
    await writeTable("page_schemas", schemas);
    await writeLog({ operator: body.author, action: "CREATE_PAGE", actionLabel: "\u521B\u5EFA\u9875\u9762", targetType: "page", targetId: pageId, detail: body.name });
    return ok(meta);
  }
  return ok(null);
});

const index$d = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$c
});

const _id_$8 = defineEventHandler(async (event) => {
  const method = event.method;
  const id = getRouterParam(event, "id") || "";
  const roles = await readTable("roles");
  const role = roles.find((role2) => role2.id === id);
  if (!role) return fail("\u89D2\u8272\u4E0D\u5B58\u5728");
  if (method === "PUT") {
    const body = await readBody(event);
    Object.assign(role, body, { updatedAt: now() });
    await writeTable("roles", roles);
    await writeLog({ operator: role.code, action: "UPDATE_ROLE", actionLabel: "\u66F4\u65B0\u89D2\u8272", targetType: "role", targetId: id, detail: role.name });
    return ok(role);
  }
  if (method === "DELETE") {
    const users = await readTable("users");
    if (users.some((user) => user.roleIds.includes(id))) return fail("\u8BE5\u89D2\u8272\u4ECD\u88AB\u7528\u6237\u5F15\u7528\uFF0C\u65E0\u6CD5\u5220\u9664");
    await writeTable("roles", roles.filter((role2) => role2.id !== id));
    await writeLog({ operator: role.code, action: "DELETE_ROLE", actionLabel: "\u5220\u9664\u89D2\u8272", targetType: "role", targetId: id, detail: role.name });
    return ok(null);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const _id_$9 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$8
});

const delete_post$2 = defineEventHandler(async (event) => {
  const body = await readBody(event);
  const roles = await readTable("roles");
  const role = roles.find((role2) => role2.id === body.id);
  if (!role) return fail("\u89D2\u8272\u4E0D\u5B58\u5728");
  const users = await readTable("users");
  if (users.some((user) => {
    var _a;
    return !user.deletedAt && ((_a = user.roleIds) == null ? void 0 : _a.includes(body.id));
  })) return fail("\u8BE5\u89D2\u8272\u4ECD\u88AB\u7528\u6237\u5F15\u7528\uFF0C\u65E0\u6CD5\u5220\u9664");
  role.deletedAt = now();
  role.updatedAt = now();
  await writeTable("roles", roles);
  await writeLog({ operator: role.code, action: "DELETE_ROLE", actionLabel: "\u5220\u9664\u89D2\u8272", targetType: "role", targetId: body.id, detail: role.name });
  return ok(null);
});

const delete_post$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: delete_post$2
});

const detail_get$2 = defineEventHandler(async (event) => {
  const query = getQuery$1(event);
  const roles = await readTable("roles");
  const role = roles.find((role2) => role2.id === query.id && !role2.deletedAt);
  if (!role) return fail("\u89D2\u8272\u4E0D\u5B58\u5728");
  return ok(role);
});

const detail_get$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: detail_get$2
});

const index_post$2 = defineEventHandler(async (event) => {
  const body = await readBody(event);
  if (!body.code || !body.name) return fail("\u7F3A\u5C11 code \u6216 name");
  const roles = await readTable("roles");
  if (roles.some((role2) => role2.code === body.code)) return fail("\u89D2\u8272\u7F16\u7801\u5DF2\u5B58\u5728");
  const timestamp = now();
  const role = {
    id: genId("r"),
    code: body.code,
    name: body.name,
    description: body.description || "",
    menuCodes: body.menuCodes || [],
    createdAt: timestamp,
    updatedAt: timestamp
  };
  roles.push(role);
  await writeTable("roles", roles);
  await writeLog({ operator: body.code, action: "CREATE_ROLE", actionLabel: "\u521B\u5EFA\u89D2\u8272", targetType: "role", targetId: role.id, detail: body.name });
  return ok(role);
});

const index_post$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index_post$2
});

const index$a = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    return ok(await readTable("roles"));
  }
  if (method === "POST") {
    const body = await readBody(event);
    const roles = await readTable("roles");
    if (roles.some((role2) => role2.code === body.code)) return fail("\u89D2\u8272\u7F16\u7801\u5DF2\u5B58\u5728");
    const timestamp = now();
    const role = {
      id: genId("r"),
      ...body,
      menuCodes: body.menuCodes || [],
      createdAt: timestamp,
      updatedAt: timestamp
    };
    roles.push(role);
    await writeTable("roles", roles);
    await writeLog({ operator: body.code, action: "CREATE_ROLE", actionLabel: "\u521B\u5EFA\u89D2\u8272", targetType: "role", targetId: role.id, detail: body.name });
    return ok(role);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const index$b = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$a
});

const list_post$2 = defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  let list = (await readTable("roles")).filter(
    (role) => !role.deletedAt
  );
  if (body.keyword) {
    const keyword = String(body.keyword).trim();
    list = list.filter((role) => role.name.includes(keyword) || role.code.includes(keyword));
  }
  return ok(list);
});

const list_post$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: list_post$2
});

const update_post$2 = defineEventHandler(async (event) => {
  const body = await readBody(event);
  const roles = await readTable("roles");
  const role = roles.find((role2) => role2.id === body.id && !role2.deletedAt);
  if (!role) return fail("\u89D2\u8272\u4E0D\u5B58\u5728");
  if (body.code !== void 0 && body.code !== role.code) {
    if (roles.some((role2) => role2.code === body.code)) return fail("\u89D2\u8272\u7F16\u7801\u5DF2\u5B58\u5728");
    role.code = body.code;
  }
  if (body.name !== void 0) role.name = body.name;
  if (body.description !== void 0) role.description = body.description;
  if (body.menuCodes !== void 0) role.menuCodes = body.menuCodes;
  role.updatedAt = now();
  await writeTable("roles", roles);
  await writeLog({ operator: role.code, action: "UPDATE_ROLE", actionLabel: "\u66F4\u65B0\u89D2\u8272", targetType: "role", targetId: body.id, detail: role.name });
  return ok(role);
});

const update_post$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: update_post$2
});

const _id_$6 = defineEventHandler(async (event) => {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const method = event.method;
  const id = getRouterParam(event, "id");
  const list = await readTable("styleSets");
  const index = list.findIndex((styleSet) => styleSet.id === id);
  if (method === "GET") {
    if (index === -1) return fail("\u6837\u5F0F\u96C6\u4E0D\u5B58\u5728", 404);
    return ok(list[index]);
  }
  if (method === "PUT") {
    if (index === -1) return fail("\u6837\u5F0F\u96C6\u4E0D\u5B58\u5728", 404);
    const body = await readBody(event);
    const old = list[index];
    if (((_a = body.code) == null ? void 0 : _a.trim()) && body.code.trim() !== old.code && list.some((styleSet) => styleSet.code === body.code.trim())) {
      return fail("\u6837\u5F0F\u96C6\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const updated = {
      ...old,
      code: (_c = (_b = body.code) == null ? void 0 : _b.trim()) != null ? _c : old.code,
      name: (_e = (_d = body.name) == null ? void 0 : _d.trim()) != null ? _e : old.name,
      description: (_g = (_f = body.description) == null ? void 0 : _f.trim()) != null ? _g : old.description,
      status: (_h = body.status) != null ? _h : old.status,
      tokens: (_i = body.tokens) != null ? _i : old.tokens,
      updatedAt: now()
    };
    list[index] = updated;
    await writeTable("styleSets", list);
    await writeLog({ operator: "admin", action: "UPDATE_STYLESET", actionLabel: "\u66F4\u65B0\u6837\u5F0F\u96C6", targetType: "styleset", targetId: id, detail: updated.name });
    return ok(updated);
  }
  if (method === "DELETE") {
    if (index === -1) return fail("\u6837\u5F0F\u96C6\u4E0D\u5B58\u5728", 404);
    const removed = list.splice(index, 1)[0];
    await writeTable("styleSets", list);
    await writeLog({ operator: "admin", action: "DELETE_STYLESET", actionLabel: "\u5220\u9664\u6837\u5F0F\u96C6", targetType: "styleset", targetId: id, detail: removed.name });
    return ok(null);
  }
  return { code: 1, data: null, message: "\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5" };
});

const _id_$7 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$6
});

const index$8 = defineEventHandler(async (event) => {
  var _a, _b, _c, _d;
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    const moduleId = query.moduleId;
    let list = await readTable("styleSets");
    if (moduleId) {
      const modules = await readTable("modules");
      const module = modules.find((module2) => module2.id === moduleId);
      if ((_a = module == null ? void 0 : module.styleSetIds) == null ? void 0 : _a.length) {
        list = list.filter((styleSet) => module.styleSetIds.includes(styleSet.id));
      } else {
        list = [];
      }
      return ok(list);
    }
    return ok({ list, total: list.length });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!((_b = body.code) == null ? void 0 : _b.trim()) || !((_c = body.name) == null ? void 0 : _c.trim())) {
      return fail("\u6837\u5F0F\u96C6\u7F16\u7801\u548C\u540D\u79F0\u4E3A\u5FC5\u586B");
    }
    const list = await readTable("styleSets");
    if (list.some((styleSet) => styleSet.code === body.code.trim())) {
      return fail("\u6837\u5F0F\u96C6\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const timestamp = now();
    const item = {
      id: genId("style"),
      code: body.code.trim(),
      name: body.name.trim(),
      description: ((_d = body.description) == null ? void 0 : _d.trim()) || "",
      status: body.status || "enabled",
      tokens: body.tokens || {},
      createdAt: timestamp,
      updatedAt: timestamp
    };
    list.push(item);
    await writeTable("styleSets", list);
    await writeLog({ operator: "admin", action: "CREATE_STYLESET", actionLabel: "\u521B\u5EFA\u6837\u5F0F\u96C6", targetType: "styleset", targetId: item.id, detail: item.name });
    return ok(item);
  }
  return { code: 1, data: null, message: "\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5" };
});

const index$9 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$8
});

const index$6 = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    return ok(await readObject("settings", { siteName: "", enableRegister: false, enableReview: false }));
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const settings = { ...await readObject("settings", { siteName: "", enableRegister: false, enableReview: false }), ...body };
    await writeObject("settings", settings);
    await writeLog({ operator: "system", action: "UPDATE_SETTINGS", actionLabel: "\u66F4\u65B0\u7CFB\u7EDF\u8BBE\u7F6E", targetType: "system", targetId: "settings", detail: body.siteName || "" });
    return ok(settings);
  }
  return { code: 1, data: null, message: "\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5" };
});

const index$7 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$6
});

const _id_$4 = defineEventHandler(async (event) => {
  const method = event.method;
  const id = getRouterParam(event, "id") || "";
  const templates = await readTable("templates");
  const template = templates.find((template2) => template2.id === id);
  if (!template) return fail("\u6A21\u677F\u4E0D\u5B58\u5728");
  if (method === "PUT") {
    const body = await readBody(event);
    Object.assign(template, body, { updatedAt: now() });
    await writeTable("templates", templates);
    await writeLog({ operator: template.author, action: "UPDATE_TEMPLATE", actionLabel: "\u66F4\u65B0\u6A21\u677F", targetType: "template", targetId: id, detail: template.name });
    return ok(template);
  }
  if (method === "DELETE") {
    await writeTable("templates", templates.filter((template2) => template2.id !== id));
    await writeLog({ operator: template.author, action: "DELETE_TEMPLATE", actionLabel: "\u5220\u9664\u6A21\u677F", targetType: "template", targetId: id, detail: template.name });
    return ok(null);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const _id_$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$4
});

const createPage_post = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event);
  const templates = await readTable("templates");
  const template = templates.find((template2) => template2.id === id);
  if (!template) return fail("\u6A21\u677F\u4E0D\u5B58\u5728");
  const newId = genId("pg");
  const timestamp = now();
  const name = body.name || template.name;
  const meta = {
    id: newId,
    name,
    description: body.description || template.description || "",
    status: "draft",
    version: 1,
    author: body.author || template.author,
    preview_img: template.preview_img || "",
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null
  };
  const pages = await readTable("pages");
  pages.push(meta);
  await writeTable("pages", pages);
  const schema = JSON.parse(JSON.stringify(template.schema));
  schema.pageId = newId;
  schema.pageName = name;
  const schemas = await readTable("page_schemas");
  schemas.push({ pageId: newId, schema });
  await writeTable("page_schemas", schemas);
  await writeLog({ operator: body.author || template.author, action: "CREATE_PAGE", actionLabel: "\u7528\u6A21\u677F\u521B\u5EFA\u9875\u9762", targetType: "page", targetId: newId, detail: `${template.name} \u2192 ${name}` });
  return ok(meta);
});

const createPage_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: createPage_post
});

const index$4 = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("templates");
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (template) => template.name.includes(keyword) || (template.description || "").includes(keyword)
      );
    }
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.schema) return fail("\u7F3A\u5C11 schema");
    const template = {
      id: genId("tpl"),
      name: body.name,
      description: body.description || "",
      preview_img: body.schema.preview_img || "",
      author: body.author || "admin",
      createdAt: now(),
      updatedAt: now(),
      schema: body.schema
    };
    const templates = await readTable("templates");
    templates.push(template);
    await writeTable("templates", templates);
    await writeLog({ operator: body.author || "admin", action: "CREATE_TEMPLATE", actionLabel: "\u521B\u5EFA\u6A21\u677F", targetType: "template", targetId: template.id, detail: body.name });
    return ok(template);
  }
  return { code: 1, data: null, message: "\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5" };
});

const index$5 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$4
});

const _id_$2 = defineEventHandler(async (event) => {
  const method = event.method;
  const id = getRouterParam(event, "id") || "";
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === id);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  if (method === "PUT") {
    const body = await readBody(event);
    Object.assign(user, body, { updatedAt: now() });
    await writeTable("users", users);
    await writeLog({ operator: user.username, action: "UPDATE_USER", actionLabel: "\u66F4\u65B0\u7528\u6237", targetType: "user", targetId: id, detail: user.username });
    return ok(user);
  }
  if (method === "DELETE") {
    await writeTable("users", users.filter((user2) => user2.id !== id));
    await writeLog({ operator: user.username, action: "DELETE_USER", actionLabel: "\u5220\u9664\u7528\u6237", targetType: "user", targetId: id });
    return ok(null);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const _id_$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_$2
});

const resetPassword_post$2 = defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id") || "";
  const body = await readBody(event) || {};
  if (!body.password) return fail("\u65B0\u5BC6\u7801\u4E0D\u80FD\u4E3A\u7A7A");
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === id);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  user.password = body.password;
  user.updatedAt = now();
  await writeTable("users", users);
  await writeLog({ operator: user.username, action: "RESET_PASSWORD", actionLabel: "\u91CD\u7F6E\u5BC6\u7801", targetType: "user", targetId: id });
  return ok(null);
});

const resetPassword_post$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: resetPassword_post$2
});

const delete_post = defineEventHandler(async (event) => {
  const body = await readBody(event);
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === body.id);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  user.deletedAt = now();
  user.updatedAt = now();
  await writeTable("users", users);
  await writeLog({ operator: user.username, action: "DELETE_USER", actionLabel: "\u5220\u9664\u7528\u6237", targetType: "user", targetId: body.id, detail: user.username });
  return ok(null);
});

const delete_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: delete_post
});

const detail_get = defineEventHandler(async (event) => {
  const query = getQuery$1(event);
  const id = query.id || "";
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === id && !user2.deletedAt);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  const { password: _pw, ...rest } = user;
  return ok(rest);
});

const detail_get$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: detail_get
});

const index_post = defineEventHandler(async (event) => {
  var _a;
  const body = await readBody(event);
  if (!body.username || !body.nickname || !body.password) return fail("\u7F3A\u5C11 username / nickname / password");
  const users = await readTable("users");
  if (users.some((user2) => user2.username === body.username)) return fail("\u7528\u6237\u540D\u5DF2\u5B58\u5728");
  const timestamp = now();
  const user = {
    id: genId("u"),
    username: body.username,
    nickname: body.nickname,
    password: body.password,
    roleIds: body.roleIds || [],
    status: (_a = body.status) != null ? _a : 1,
    createdAt: timestamp,
    updatedAt: timestamp
  };
  users.push(user);
  await writeTable("users", users);
  await writeLog({ operator: body.username, action: "CREATE_USER", actionLabel: "\u521B\u5EFA\u7528\u6237", targetType: "user", targetId: user.id, detail: body.username });
  return ok(user);
});

const index_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index_post
});

const index$2 = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    const all = await readTable("users");
    let list = all;
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter((user) => user.username.includes(keyword) || user.nickname.includes(keyword));
    }
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    const pageRows = list.slice(start, start + pageSize).map(({ password: _pwd, ...rest }) => rest);
    return ok({
      rows: pageRows,
      total,
      extra: {
        nickname: { visible: true },
        username: { visible: true },
        phone: { visible: false },
        email: { visible: false },
        status: { visible: true }
      }
    });
  }
  if (method === "POST") {
    const body = await readBody(event);
    const users = await readTable("users");
    if (users.some((user2) => user2.username === body.username)) return fail("\u7528\u6237\u540D\u5DF2\u5B58\u5728");
    const timestamp = now();
    const user = { id: genId("u"), ...body, createdAt: timestamp, updatedAt: timestamp };
    users.push(user);
    await writeTable("users", users);
    await writeLog({ operator: body.username, action: "CREATE_USER", actionLabel: "\u521B\u5EFA\u7528\u6237", targetType: "user", targetId: user.id, detail: body.username });
    return ok(user);
  }
  return fail("\u4E0D\u652F\u6301\u7684\u8BF7\u6C42\u65B9\u6CD5");
});

const index$3 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index$2
});

function sanitize(user) {
  const { password: _pw, deletedAt: _del, ...rest } = user;
  return rest;
}
const list_post = defineEventHandler(async (event) => {
  const body = await readBody(event).catch(() => ({}));
  const page = Number(body.page || 1);
  const pageSize = Number(body.pageSize || 10);
  let list = (await readTable("users")).filter((user) => !user.deletedAt);
  if (body.keyword) {
    const keyword = String(body.keyword).trim();
    list = list.filter((user) => user.username.includes(keyword) || user.nickname.includes(keyword));
  }
  if (body.status !== void 0 && body.status !== "") {
    list = list.filter((user) => String(user.status) === String(body.status));
  }
  if (body.roleId) list = list.filter((user) => {
    var _a;
    return (_a = user.roleIds) == null ? void 0 : _a.includes(body.roleId);
  });
  const total = list.length;
  const start = (page - 1) * pageSize;
  const rows = list.slice(start, start + pageSize).map(sanitize);
  return ok({
    rows,
    total,
    extra: {
      nickname: { visible: true },
      username: { visible: true },
      phone: { visible: false },
      email: { visible: false },
      status: { visible: true }
    }
  });
});

const list_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: list_post
});

const resetPassword_post = defineEventHandler(async (event) => {
  const body = await readBody(event);
  if (!body.newPassword) return fail("\u65B0\u5BC6\u7801\u4E0D\u80FD\u4E3A\u7A7A");
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === body.id && !user2.deletedAt);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  user.password = body.newPassword;
  user.updatedAt = now();
  await writeTable("users", users);
  await writeLog({ operator: user.username, action: "RESET_PASSWORD", actionLabel: "\u91CD\u7F6E\u5BC6\u7801", targetType: "user", targetId: body.id, detail: user.username });
  return ok(null);
});

const resetPassword_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: resetPassword_post
});

const update_post = defineEventHandler(async (event) => {
  const body = await readBody(event);
  const users = await readTable("users");
  const user = users.find((user2) => user2.id === body.id && !user2.deletedAt);
  if (!user) return fail("\u7528\u6237\u4E0D\u5B58\u5728");
  if (body.nickname !== void 0) user.nickname = body.nickname;
  if (body.roleIds !== void 0) user.roleIds = body.roleIds;
  if (body.status !== void 0) user.status = body.status;
  user.updatedAt = now();
  await writeTable("users", users);
  await writeLog({ operator: user.username, action: "UPDATE_USER", actionLabel: "\u66F4\u65B0\u7528\u6237", targetType: "user", targetId: body.id, detail: user.username });
  return ok(user);
});

const update_post$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: update_post
});

const VALUE_TYPES$1 = ["string", "number", "boolean", "object"];
const _id_ = defineEventHandler(async (event) => {
  const { id } = getRouterParams(event);
  const variables = await readTable("variables");
  const index = variables.findIndex((variable) => variable.id === id);
  if (index === -1) return fail("\u53D8\u91CF\u4E0D\u5B58\u5728", 404);
  const method = event.method;
  if (method === "GET") {
    return ok(variables[index]);
  }
  if (method === "PUT") {
    const body = await readBody(event);
    const current = variables[index];
    if (body.code && body.code !== current.code && variables.some((variable) => variable.code === body.code)) {
      return fail("\u53D8\u91CF\u7F16\u7801\u5DF2\u5B58\u5728");
    }
    const updated = {
      ...current,
      ...body,
      id: current.id,
      code: body.code || current.code,
      moduleId: body.moduleId || current.moduleId,
      valueType: body.valueType && VALUE_TYPES$1.includes(body.valueType) ? body.valueType : current.valueType,
      updatedAt: now()
    };
    variables[index] = updated;
    await writeTable("variables", variables);
    await writeLog({
      operator: body.operator || "admin",
      action: "UPDATE_VARIABLE",
      actionLabel: "\u66F4\u65B0\u6A21\u5757\u53D8\u91CF",
      targetType: "variable",
      targetId: id,
      detail: updated.name
    });
    return ok(updated);
  }
  if (method === "DELETE") {
    const [removed] = variables.splice(index, 1);
    await writeTable("variables", variables);
    await writeLog({
      operator: "admin",
      action: "DELETE_VARIABLE",
      actionLabel: "\u5220\u9664\u6A21\u5757\u53D8\u91CF",
      targetType: "variable",
      targetId: id,
      detail: removed.name
    });
    return ok(null);
  }
  return ok(null);
});

const _id_$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: _id_
});

const VALUE_TYPES = ["string", "number", "boolean", "object"];
const index = defineEventHandler(async (event) => {
  const method = event.method;
  if (method === "GET") {
    const query = getQuery$1(event);
    let list = await readTable("variables");
    if (query.keyword) {
      const keyword = query.keyword.trim();
      list = list.filter(
        (variable) => variable.name.includes(keyword) || variable.code.includes(keyword) || (variable.description || "").includes(keyword)
      );
    }
    if (query.moduleId) list = list.filter((variable) => variable.moduleId === query.moduleId);
    if (query.valueType) list = list.filter((variable) => variable.valueType === query.valueType);
    if (query.status) list = list.filter((variable) => variable.status === query.status);
    list = list.slice().sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
    const total = list.length;
    const page = Number(query.page || 1);
    const pageSize = Number(query.pageSize || 10);
    const start = (page - 1) * pageSize;
    return ok({ list: list.slice(start, start + pageSize), total });
  }
  if (method === "POST") {
    const body = await readBody(event);
    if (!body.code || !body.name || !body.moduleId) return fail("\u7F3A\u5C11 code\u3001name \u6216 moduleId");
    const variables = await readTable("variables");
    if (variables.some((variable2) => variable2.code === body.code)) return fail("\u53D8\u91CF\u7F16\u7801\u5DF2\u5B58\u5728");
    const { operator, ...rest } = body;
    const timestamp = now();
    const variable = {
      id: genId("var"),
      ...rest,
      code: rest.code,
      name: rest.name,
      moduleId: rest.moduleId,
      valueType: VALUE_TYPES.includes(rest.valueType) ? rest.valueType : "string",
      value: rest.value,
      status: rest.status || "enabled",
      description: rest.description || "",
      createdAt: timestamp,
      updatedAt: timestamp
    };
    variables.push(variable);
    await writeTable("variables", variables);
    await writeLog({
      operator: operator || "admin",
      action: "CREATE_VARIABLE",
      actionLabel: "\u521B\u5EFA\u6A21\u5757\u53D8\u91CF",
      targetType: "variable",
      targetId: variable.id,
      detail: variable.name
    });
    return ok(variable);
  }
  return ok(null);
});

const index$1 = /*#__PURE__*/Object.freeze({
  __proto__: null,
  default: index
});
//# sourceMappingURL=index.mjs.map
