const __vite__mapDeps = (
  i,
  m = __vite__mapDeps,
  d = m.f || (m.f = ["assets/pdf-xDL6sYGW.js", "assets/index-D18kgy0P.js"]),
) => i.map((i) => d[i]);
import {
  a as parseRedirect,
  c as require_react,
  i as isRedirect,
  l as __toESM,
  n as require_jsx_runtime,
  o as getStartOptions,
  r as createClientRpc,
  s as TSS_SERVER_FUNCTION_FACTORY,
  t as __vitePreload,
} from "./index-D18kgy0P.js";
//#region node_modules/cookie-es/dist/index.mjs
function splitSetCookieString(cookiesString) {
  if (Array.isArray(cookiesString))
    return cookiesString.flatMap((c) => splitSetCookieString(c));
  if (typeof cookiesString !== "string") return [];
  const cookiesStrings = [];
  let pos = 0;
  let start;
  let ch;
  let lastComma;
  let nextStart;
  let cookiesSeparatorFound;
  const skipWhitespace = () => {
    while (pos < cookiesString.length && /\s/.test(cookiesString.charAt(pos)))
      pos += 1;
    return pos < cookiesString.length;
  };
  const notSpecialChar = () => {
    ch = cookiesString.charAt(pos);
    return ch !== "=" && ch !== ";" && ch !== ",";
  };
  while (pos < cookiesString.length) {
    start = pos;
    cookiesSeparatorFound = false;
    while (skipWhitespace()) {
      ch = cookiesString.charAt(pos);
      if (ch === ",") {
        lastComma = pos;
        pos += 1;
        skipWhitespace();
        nextStart = pos;
        while (pos < cookiesString.length && notSpecialChar()) pos += 1;
        if (pos < cookiesString.length && cookiesString.charAt(pos) === "=") {
          cookiesSeparatorFound = true;
          pos = nextStart;
          cookiesStrings.push(cookiesString.slice(start, lastComma));
          start = pos;
        } else pos = lastComma + 1;
      } else pos += 1;
    }
    if (!cookiesSeparatorFound || pos >= cookiesString.length)
      cookiesStrings.push(cookiesString.slice(start));
  }
  return cookiesStrings;
}
//#endregion
//#region node_modules/@tanstack/router-core/dist/esm/ssr/headers.js
function toHeadersInstance(init) {
  if (init instanceof Headers) return init;
  else if (Array.isArray(init)) return new Headers(init);
  else if (typeof init === "object") return new Headers(init);
  else return null;
}
function mergeHeaders(...headers) {
  return headers.reduce((acc, header) => {
    const headersInstance = toHeadersInstance(header);
    if (!headersInstance) return acc;
    for (const [key, value] of headersInstance.entries())
      if (key === "set-cookie")
        splitSetCookieString(value).forEach((cookie) =>
          acc.append("set-cookie", cookie),
        );
      else acc.set(key, value);
    return acc;
  }, new Headers());
}
//#endregion
//#region node_modules/@tanstack/start-client-core/dist/esm/safeObjectMerge.js
function isSafeKey(key) {
  return key !== "__proto__" && key !== "constructor" && key !== "prototype";
}
/**
 * Merge target and source into a new null-proto object, filtering dangerous keys.
 */
function safeObjectMerge(target, source) {
  const result = Object.create(null);
  if (target) {
    for (const key of Object.keys(target))
      if (isSafeKey(key)) result[key] = target[key];
  }
  if (source && typeof source === "object") {
    for (const key of Object.keys(source))
      if (isSafeKey(key)) result[key] = source[key];
  }
  return result;
}
/**
 * Create a null-prototype object, optionally copying from source.
 */
function createNullProtoObject(source) {
  if (!source) return Object.create(null);
  const obj = Object.create(null);
  for (const key of Object.keys(source))
    if (isSafeKey(key)) obj[key] = source[key];
  return obj;
}
//#endregion
//#region node_modules/@tanstack/start-client-core/dist/esm/getStartContextServerOnly.js
var getStartContextServerOnly = () => {
  throw new Error(
    "createServerOnlyFn() functions can only be called on the server!",
  );
};
//#endregion
//#region node_modules/@tanstack/start-client-core/dist/esm/createServerFn.js
var createServerFn = (options, __opts) => {
  const resolvedOptions = __opts || options || {};
  if (typeof resolvedOptions.method === "undefined")
    resolvedOptions.method = "GET";
  const setValidator = (validator) => {
    return createServerFn(void 0, {
      ...resolvedOptions,
      validator,
      inputValidator: validator,
    });
  };
  const res = {
    options: resolvedOptions,
    middleware: (middleware) => {
      const newMiddleware = [...(resolvedOptions.middleware || [])];
      middleware.forEach((item) => {
        if (TSS_SERVER_FUNCTION_FACTORY in item) {
          if (item.options.middleware)
            newMiddleware.push(...item.options.middleware);
        } else newMiddleware.push(item);
      });
      const res = createServerFn(void 0, {
        ...resolvedOptions,
        middleware: newMiddleware,
      });
      res[TSS_SERVER_FUNCTION_FACTORY] = true;
      return res;
    },
    validator: setValidator,
    inputValidator: setValidator,
    handler: (...args) => {
      const [extractedFn, serverFn] = args;
      const newOptions = {
        ...resolvedOptions,
        extractedFn,
        serverFn,
      };
      const resolvedMiddleware = [
        ...(newOptions.middleware || []),
        serverFnBaseToMiddleware(newOptions),
      ];
      extractedFn.method = resolvedOptions.method;
      return Object.assign(
        async (opts) => {
          const result = await executeMiddleware(resolvedMiddleware, "client", {
            ...extractedFn,
            ...newOptions,
            data: opts?.data,
            headers: opts?.headers,
            signal: opts?.signal,
            fetch: opts?.fetch,
            context: createNullProtoObject(),
          });
          const redirect = parseRedirect(result.error);
          if (redirect) throw redirect;
          if (result.error) throw result.error;
          return result.result;
        },
        {
          ...extractedFn,
          method: resolvedOptions.method,
          __executeServer: async (opts) => {
            const startContext = getStartContextServerOnly();
            const serverContextAfterGlobalMiddlewares =
              startContext.contextAfterGlobalMiddlewares;
            const ctx = {
              ...extractedFn,
              data: opts.data,
              method: opts.method ?? resolvedOptions.method,
              serverFnMeta: extractedFn.serverFnMeta,
              context: safeObjectMerge(
                opts.context,
                serverContextAfterGlobalMiddlewares,
              ),
              request: startContext.request,
            };
            return await executeMiddleware(
              resolvedMiddleware,
              "server",
              ctx,
            ).then((d) => ({
              result: d.result,
              error: d.error,
              context: d.sendContext,
            }));
          },
        },
      );
    },
  };
  const fun = (options) => {
    return createServerFn(void 0, {
      ...resolvedOptions,
      ...options,
    });
  };
  return Object.assign(fun, res);
};
async function executeMiddleware(middlewares, env, opts) {
  let flattenedMiddlewares = flattenMiddlewares([
    ...(getStartOptions()?.functionMiddleware || []),
    ...middlewares,
  ]);
  if (env === "server") {
    const startContext = getStartContextServerOnly({ throwIfNotFound: false });
    if (startContext?.executedRequestMiddlewares)
      flattenedMiddlewares = flattenedMiddlewares.filter(
        (m) => !startContext.executedRequestMiddlewares.has(m),
      );
  }
  const callNextMiddleware = async (ctx) => {
    const nextMiddleware = flattenedMiddlewares.shift();
    if (!nextMiddleware) return ctx;
    try {
      let validator =
        "validator" in nextMiddleware.options
          ? nextMiddleware.options.validator
          : void 0;
      if (!validator && "inputValidator" in nextMiddleware.options)
        validator = nextMiddleware.options.inputValidator;
      if (validator && env === "server")
        ctx.data = await execValidator(validator, ctx.data);
      let middlewareFn = void 0;
      if (env === "client") {
        if ("client" in nextMiddleware.options)
          middlewareFn = nextMiddleware.options.client;
      } else if ("server" in nextMiddleware.options)
        middlewareFn = nextMiddleware.options.server;
      if (middlewareFn) {
        const userNext = async (userCtx = {}) => {
          const nextCtx = {
            ...ctx,
            ...userCtx,
            context: safeObjectMerge(ctx.context, userCtx.context),
            sendContext: safeObjectMerge(ctx.sendContext, userCtx.sendContext),
            headers: mergeHeaders(ctx.headers, userCtx.headers),
            _callSiteFetch: ctx._callSiteFetch,
            fetch: ctx._callSiteFetch ?? userCtx.fetch ?? ctx.fetch,
            result:
              userCtx.result !== void 0
                ? userCtx.result
                : userCtx instanceof Response
                  ? userCtx
                  : ctx.result,
            error: userCtx.error ?? ctx.error,
          };
          const result = await callNextMiddleware(nextCtx);
          if (result.error) throw result.error;
          return result;
        };
        const result = await middlewareFn({
          ...ctx,
          next: userNext,
        });
        if (isRedirect(result))
          return {
            ...ctx,
            error: result,
          };
        if (result instanceof Response)
          return {
            ...ctx,
            result,
          };
        if (!result)
          throw new Error(
            "User middleware returned undefined. You must call next() or return a result in your middlewares.",
          );
        return result;
      }
      return callNextMiddleware(ctx);
    } catch (error) {
      return {
        ...ctx,
        error,
      };
    }
  };
  return callNextMiddleware({
    ...opts,
    headers: opts.headers || {},
    sendContext: opts.sendContext || {},
    context: opts.context || createNullProtoObject(),
    _callSiteFetch: opts.fetch,
  });
}
function flattenMiddlewares(middlewares, maxDepth = 100) {
  const seen = /* @__PURE__ */ new Set();
  const flattened = [];
  const recurse = (middleware, depth) => {
    if (depth > maxDepth)
      throw new Error(
        `Middleware nesting depth exceeded maximum of ${maxDepth}. Check for circular references.`,
      );
    middleware.forEach((m) => {
      if (m.options.middleware) recurse(m.options.middleware, depth + 1);
      if (!seen.has(m)) {
        seen.add(m);
        flattened.push(m);
      }
    });
  };
  recurse(middlewares, 0);
  return flattened;
}
async function execValidator(validator, input) {
  if (validator == null) return {};
  if ("~standard" in validator) {
    const result = await validator["~standard"].validate(input);
    if (result.issues)
      throw new Error(JSON.stringify(result.issues, void 0, 2));
    return result.value;
  }
  if ("parse" in validator) return validator.parse(input);
  if (typeof validator === "function") return validator(input);
  throw new Error("Invalid validator type!");
}
function serverFnBaseToMiddleware(options) {
  return {
    "~types": void 0,
    options: {
      inputValidator: options.validator ?? options.inputValidator,
      client: async ({ next, sendContext, fetch, ...ctx }) => {
        const payload = {
          ...ctx,
          context: sendContext,
          fetch,
        };
        return next(await options.extractedFn?.(payload));
      },
      server: async ({ next, ...ctx }) => {
        const result = await options.serverFn?.(ctx);
        return next({
          ...ctx,
          result,
        });
      },
    },
  };
}
//#endregion
//#region node_modules/lucide-react/dist/esm/shared/src/utils/mergeClasses.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var mergeClasses = (...classes) =>
  classes
    .filter((className, index, array) => {
      return (
        Boolean(className) &&
        className.trim() !== "" &&
        array.indexOf(className) === index
      );
    })
    .join(" ")
    .trim();
//#endregion
//#region node_modules/lucide-react/dist/esm/shared/src/utils/toKebabCase.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var toKebabCase = (string) =>
  string.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
//#endregion
//#region node_modules/lucide-react/dist/esm/shared/src/utils/toCamelCase.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var toCamelCase = (string) =>
  string.replace(/^([A-Z])|[\s-_]+(\w)/g, (match, p1, p2) =>
    p2 ? p2.toUpperCase() : p1.toLowerCase(),
  );
//#endregion
//#region node_modules/lucide-react/dist/esm/shared/src/utils/toPascalCase.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var toPascalCase = (string) => {
  const camelCase = toCamelCase(string);
  return camelCase.charAt(0).toUpperCase() + camelCase.slice(1);
};
//#endregion
//#region node_modules/lucide-react/dist/esm/defaultAttributes.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var defaultAttributes = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};
//#endregion
//#region node_modules/lucide-react/dist/esm/shared/src/utils/hasA11yProp.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var hasA11yProp = (props) => {
  for (const prop in props)
    if (prop.startsWith("aria-") || prop === "role" || prop === "title")
      return true;
  return false;
};
//#endregion
//#region node_modules/lucide-react/dist/esm/Icon.js
var import_react = /* @__PURE__ */ __toESM(require_react());
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Icon = (0, import_react.forwardRef)(
  (
    {
      color = "currentColor",
      size = 24,
      strokeWidth = 2,
      absoluteStrokeWidth,
      className = "",
      children,
      iconNode,
      ...rest
    },
    ref,
  ) =>
    (0, import_react.createElement)(
      "svg",
      {
        ref,
        ...defaultAttributes,
        width: size,
        height: size,
        stroke: color,
        strokeWidth: absoluteStrokeWidth
          ? (Number(strokeWidth) * 24) / Number(size)
          : strokeWidth,
        className: mergeClasses("lucide", className),
        ...(!children && !hasA11yProp(rest) && { "aria-hidden": "true" }),
        ...rest,
      },
      [
        ...iconNode.map(([tag, attrs]) =>
          (0, import_react.createElement)(tag, attrs),
        ),
        ...(Array.isArray(children) ? children : [children]),
      ],
    ),
);
//#endregion
//#region node_modules/lucide-react/dist/esm/createLucideIcon.js
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var createLucideIcon = (iconName, iconNode) => {
  const Component = (0, import_react.forwardRef)(
    ({ className, ...props }, ref) =>
      (0, import_react.createElement)(Icon, {
        ref,
        iconNode,
        className: mergeClasses(
          `lucide-${toKebabCase(toPascalCase(iconName))}`,
          `lucide-${iconName}`,
          className,
        ),
        ...props,
      }),
  );
  Component.displayName = toPascalCase(iconName);
  return Component;
};
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Award = createLucideIcon("award", [
  [
    "path",
    {
      d: "m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526",
      key: "1yiouv",
    },
  ],
  [
    "circle",
    {
      cx: "12",
      cy: "8",
      r: "6",
      key: "1vp47v",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var CircleCheck = createLucideIcon("circle-check", [
  [
    "circle",
    {
      cx: "12",
      cy: "12",
      r: "10",
      key: "1mglay",
    },
  ],
  [
    "path",
    {
      d: "m9 12 2 2 4-4",
      key: "dzmm74",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var FileText = createLucideIcon("file-text", [
  [
    "path",
    {
      d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z",
      key: "1oefj6",
    },
  ],
  [
    "path",
    {
      d: "M14 2v5a1 1 0 0 0 1 1h5",
      key: "wfsgrz",
    },
  ],
  [
    "path",
    {
      d: "M10 9H8",
      key: "b1mrlr",
    },
  ],
  [
    "path",
    {
      d: "M16 13H8",
      key: "t4e002",
    },
  ],
  [
    "path",
    {
      d: "M16 17H8",
      key: "z1uh3a",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Gamepad = createLucideIcon("gamepad", [
  [
    "line",
    {
      x1: "6",
      x2: "10",
      y1: "12",
      y2: "12",
      key: "161bw2",
    },
  ],
  [
    "line",
    {
      x1: "8",
      x2: "8",
      y1: "10",
      y2: "14",
      key: "1i6ji0",
    },
  ],
  [
    "line",
    {
      x1: "15",
      x2: "15.01",
      y1: "13",
      y2: "13",
      key: "dqpgro",
    },
  ],
  [
    "line",
    {
      x1: "18",
      x2: "18.01",
      y1: "11",
      y2: "11",
      key: "meh2c",
    },
  ],
  [
    "rect",
    {
      width: "20",
      height: "12",
      x: "2",
      y: "6",
      rx: "2",
      key: "9lu3g6",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Hand = createLucideIcon("hand", [
  [
    "path",
    {
      d: "M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2",
      key: "1fvzgz",
    },
  ],
  [
    "path",
    {
      d: "M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2",
      key: "1kc0my",
    },
  ],
  [
    "path",
    {
      d: "M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8",
      key: "10h0bg",
    },
  ],
  [
    "path",
    {
      d: "M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",
      key: "1s1gnw",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Keyboard = createLucideIcon("keyboard", [
  [
    "path",
    {
      d: "M10 8h.01",
      key: "1r9ogq",
    },
  ],
  [
    "path",
    {
      d: "M12 12h.01",
      key: "1mp3jc",
    },
  ],
  [
    "path",
    {
      d: "M14 8h.01",
      key: "1primd",
    },
  ],
  [
    "path",
    {
      d: "M16 12h.01",
      key: "1l6xoz",
    },
  ],
  [
    "path",
    {
      d: "M18 8h.01",
      key: "emo2bl",
    },
  ],
  [
    "path",
    {
      d: "M6 8h.01",
      key: "x9i8wu",
    },
  ],
  [
    "path",
    {
      d: "M7 16h10",
      key: "wp8him",
    },
  ],
  [
    "path",
    {
      d: "M8 12h.01",
      key: "czm47f",
    },
  ],
  [
    "rect",
    {
      width: "20",
      height: "16",
      x: "2",
      y: "4",
      rx: "2",
      key: "18n3k1",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Lightbulb = createLucideIcon("lightbulb", [
  [
    "path",
    {
      d: "M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5",
      key: "1gvzjb",
    },
  ],
  [
    "path",
    {
      d: "M9 18h6",
      key: "x1upvd",
    },
  ],
  [
    "path",
    {
      d: "M10 22h4",
      key: "ceow96",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var LoaderCircle = createLucideIcon("loader-circle", [
  [
    "path",
    {
      d: "M21 12a9 9 0 1 1-6.219-8.56",
      key: "13zald",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Lock = createLucideIcon("lock", [
  [
    "rect",
    {
      width: "18",
      height: "11",
      x: "3",
      y: "11",
      rx: "2",
      ry: "2",
      key: "1w4ew1",
    },
  ],
  [
    "path",
    {
      d: "M7 11V7a5 5 0 0 1 10 0v4",
      key: "fwvmzm",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var LogIn = createLucideIcon("log-in", [
  [
    "path",
    {
      d: "m10 17 5-5-5-5",
      key: "1bsop3",
    },
  ],
  [
    "path",
    {
      d: "M15 12H3",
      key: "6jk70r",
    },
  ],
  [
    "path",
    {
      d: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4",
      key: "u53s6r",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var LogOut = createLucideIcon("log-out", [
  [
    "path",
    {
      d: "m16 17 5-5-5-5",
      key: "1bji2h",
    },
  ],
  [
    "path",
    {
      d: "M21 12H9",
      key: "dn1m92",
    },
  ],
  [
    "path",
    {
      d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
      key: "1uf3rs",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var MessageCircleMore = createLucideIcon("message-circle-more", [
  [
    "path",
    {
      d: "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719",
      key: "1sd12s",
    },
  ],
  [
    "path",
    {
      d: "M8 12h.01",
      key: "czm47f",
    },
  ],
  [
    "path",
    {
      d: "M12 12h.01",
      key: "1mp3jc",
    },
  ],
  [
    "path",
    {
      d: "M16 12h.01",
      key: "1l6xoz",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var MicOff = createLucideIcon("mic-off", [
  [
    "path",
    {
      d: "M12 19v3",
      key: "npa21l",
    },
  ],
  [
    "path",
    {
      d: "M15 9.34V5a3 3 0 0 0-5.68-1.33",
      key: "1gzdoj",
    },
  ],
  [
    "path",
    {
      d: "M16.95 16.95A7 7 0 0 1 5 12v-2",
      key: "cqa7eg",
    },
  ],
  [
    "path",
    {
      d: "M18.89 13.23A7 7 0 0 0 19 12v-2",
      key: "16hl24",
    },
  ],
  [
    "path",
    {
      d: "m2 2 20 20",
      key: "1ooewy",
    },
  ],
  [
    "path",
    {
      d: "M9 9v3a3 3 0 0 0 5.12 2.12",
      key: "r2i35w",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Mic = createLucideIcon("mic", [
  [
    "path",
    {
      d: "M12 19v3",
      key: "npa21l",
    },
  ],
  [
    "path",
    {
      d: "M19 10v2a7 7 0 0 1-14 0v-2",
      key: "1vc78b",
    },
  ],
  [
    "rect",
    {
      x: "9",
      y: "2",
      width: "6",
      height: "13",
      rx: "3",
      key: "s6n7sd",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var RotateCcw = createLucideIcon("rotate-ccw", [
  [
    "path",
    {
      d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",
      key: "1357e3",
    },
  ],
  [
    "path",
    {
      d: "M3 3v5h5",
      key: "1xhq8a",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var SkipForward = createLucideIcon("skip-forward", [
  [
    "path",
    {
      d: "M21 4v16",
      key: "7j8fe9",
    },
  ],
  [
    "path",
    {
      d: "M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z",
      key: "zs4d6",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Square = createLucideIcon("square", [
  [
    "rect",
    {
      width: "18",
      height: "18",
      x: "3",
      y: "3",
      rx: "2",
      key: "afitv7",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Timer = createLucideIcon("timer", [
  [
    "line",
    {
      x1: "10",
      x2: "14",
      y1: "2",
      y2: "2",
      key: "14vaq8",
    },
  ],
  [
    "line",
    {
      x1: "12",
      x2: "15",
      y1: "14",
      y2: "11",
      key: "17fdiu",
    },
  ],
  [
    "circle",
    {
      cx: "12",
      cy: "14",
      r: "8",
      key: "1e1u0o",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var TrendingUp = createLucideIcon("trending-up", [
  [
    "path",
    {
      d: "M16 7h6v6",
      key: "box55l",
    },
  ],
  [
    "path",
    {
      d: "m22 7-8.5 8.5-5-5L2 17",
      key: "1t1m79",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var TriangleAlert = createLucideIcon("triangle-alert", [
  [
    "path",
    {
      d: "m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",
      key: "wmoenq",
    },
  ],
  [
    "path",
    {
      d: "M12 9v4",
      key: "juzpu7",
    },
  ],
  [
    "path",
    {
      d: "M12 17h.01",
      key: "p32p05",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Upload = createLucideIcon("upload", [
  [
    "path",
    {
      d: "M12 3v12",
      key: "1x0j5s",
    },
  ],
  [
    "path",
    {
      d: "m17 8-5-5-5 5",
      key: "7q97r8",
    },
  ],
  [
    "path",
    {
      d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
      key: "ih7n3h",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var UserPlus = createLucideIcon("user-plus", [
  [
    "path",
    {
      d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
      key: "1yyitq",
    },
  ],
  [
    "circle",
    {
      cx: "9",
      cy: "7",
      r: "4",
      key: "nufk8",
    },
  ],
  [
    "line",
    {
      x1: "19",
      x2: "19",
      y1: "8",
      y2: "14",
      key: "1bvyxn",
    },
  ],
  [
    "line",
    {
      x1: "22",
      x2: "16",
      y1: "11",
      y2: "11",
      key: "1shjgl",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Volume2 = createLucideIcon("volume-2", [
  [
    "path",
    {
      d: "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
      key: "uqj9uw",
    },
  ],
  [
    "path",
    {
      d: "M16 9a5 5 0 0 1 0 6",
      key: "1q6k2b",
    },
  ],
  [
    "path",
    {
      d: "M19.364 18.364a9 9 0 0 0 0-12.728",
      key: "ijwkga",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var VolumeX = createLucideIcon("volume-x", [
  [
    "path",
    {
      d: "M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z",
      key: "uqj9uw",
    },
  ],
  [
    "line",
    {
      x1: "22",
      x2: "16",
      y1: "9",
      y2: "15",
      key: "1ewh16",
    },
  ],
  [
    "line",
    {
      x1: "16",
      x2: "22",
      y1: "9",
      y2: "15",
      key: "5ykzw1",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var X = createLucideIcon("x", [
  [
    "path",
    {
      d: "M18 6 6 18",
      key: "1bl5f8",
    },
  ],
  [
    "path",
    {
      d: "m6 6 12 12",
      key: "d8bk6v",
    },
  ],
]);
/**
 * @license lucide-react v0.575.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */
var Zap = createLucideIcon("zap", [
  [
    "path",
    {
      d: "M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",
      key: "1xq2db",
    },
  ],
]);
//#endregion
//#region src/lib/passgate/auth.ts
var ACCOUNTS_KEY = "passgate_accounts_v1";
var SESSION_KEY = "passgate_session_v1";
function simpleHash(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}
function readAccounts() {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeAccounts(accounts) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}
function getStoredSession() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.id === "string" ? parsed : null;
  } catch {
    return null;
  }
}
function saveSession(user) {
  if (typeof window === "undefined") return;
  try {
    if (!user) localStorage.removeItem(SESSION_KEY);
    else localStorage.setItem(SESSION_KEY, JSON.stringify(user));
  } catch {}
}
function signUpLocal(username, password) {
  const clean = username.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(clean))
    return {
      ok: false,
      error: "아이디는 영문 소문자·숫자·밑줄로 3~20자여야 해요.",
    };
  if (password.length < 6)
    return {
      ok: false,
      error: "비밀번호는 6자 이상이어야 해요.",
    };
  const accounts = readAccounts();
  if (accounts.some((a) => a.username === clean))
    return {
      ok: false,
      error: "이미 사용 중인 아이디예요.",
    };
  const account = {
    id: `u_${Date.now().toString(36)}`,
    username: clean,
    passwordHash: simpleHash(`${clean}:${password}`),
  };
  writeAccounts([...accounts, account]);
  const user = {
    id: account.id,
    username: clean,
    isGuest: false,
  };
  saveSession(user);
  return {
    ok: true,
    user,
  };
}
function signInLocal(username, password) {
  const clean = username.trim().toLowerCase();
  if (clean.length < 3 || password.length < 6)
    return {
      ok: false,
      error: "아이디(3자 이상)와 비밀번호(6자 이상)를 입력하세요.",
    };
  const found = readAccounts().find((a) => a.username === clean);
  if (!found || found.passwordHash !== simpleHash(`${clean}:${password}`))
    return {
      ok: false,
      error: "아이디 또는 비밀번호가 올바르지 않습니다.",
    };
  const user = {
    id: found.id,
    username: found.username,
    isGuest: false,
  };
  saveSession(user);
  return {
    ok: true,
    user,
  };
}
function signInGuest() {
  const user = {
    id: "guest",
    username: null,
    isGuest: true,
  };
  saveSession(null);
  return user;
}
function signOutLocal() {
  saveSession(null);
}
//#endregion
//#region src/lib/passgate/sfx.ts
/**
 * Retro Web Audio API sound effects for buttons, typing, countdown, and AI interrupts.
 * Pure browser-side, zero external audio assets.
 */
var ctx = null;
var globalMuted = false;
var lastTickAt = 0;
function getCtx() {
  if (typeof window === "undefined" || globalMuted) return null;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!ctx)
    try {
      ctx = new AudioCtor();
    } catch {
      return null;
    }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
function setSfxMuted(muted) {
  globalMuted = muted;
}
function tone(
  freq,
  duration,
  type = "square",
  gainVal = 0.05,
  delay = 0,
  endFreq,
) {
  const c = getCtx();
  if (!c) return;
  try {
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== void 0)
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, endFreq),
        now + duration,
      );
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  } catch {}
}
/** Standard pixel UI button click */
function playClick() {
  tone(620, 0.045, "square", 0.04, 0, 420);
}
/** Primary action / confirm chime */
function playConfirm() {
  tone(523.25, 0.07, "square", 0.045, 0);
  tone(783.99, 0.11, "square", 0.045, 0.06);
}
/** Subtle mechanical keystroke tick for typing mode */
function playTick() {
  const now = Date.now();
  if (now - lastTickAt < 38) return;
  lastTickAt = now;
  tone(860 + Math.random() * 180, 0.025, "triangle", 0.032, 0, 320);
}
/** Countdown tick */
function playCountdownBeep(urgent = false) {
  tone(
    urgent ? 880 : 440,
    urgent ? 0.09 : 0.05,
    "square",
    urgent ? 0.045 : 0.028,
  );
}
/** Sharp attention chime when interviewer interrupts mid-answer */
function playInterruptAlert() {
  tone(740, 0.08, "sawtooth", 0.055, 0);
  tone(554.37, 0.14, "sawtooth", 0.055, 0.085);
}
/** Soft transition blip */
function playNext() {
  tone(440, 0.05, "triangle", 0.035, 0, 660);
}
//#endregion
//#region src/components/passgate/LoginScreen.tsx
var import_jsx_runtime = require_jsx_runtime();
function LoginScreen({ onAuth, onGuest }) {
  const [mode, setMode] = (0, import_react.useState)("choose");
  const [username, setUsername] = (0, import_react.useState)("");
  const [password, setPassword] = (0, import_react.useState)("");
  const [confirm, setConfirm] = (0, import_react.useState)("");
  const [loading, setLoading] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  const handleLogin = () => {
    setError(null);
    setLoading(true);
    const r = signInLocal(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    playConfirm();
    onAuth(r.user);
  };
  const handleSignup = () => {
    setError(null);
    if (password !== confirm) {
      setError("비밀번호가 서로 달라요.");
      return;
    }
    setLoading(true);
    const r = signUpLocal(username, password);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    playConfirm();
    onAuth(r.user);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className:
      "min-h-screen flex flex-col items-center justify-center px-4 py-10",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
        className: "text-center mb-8 animate-press-start",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
            className:
              "font-pixel text-3xl md:text-5xl text-[#ffd700] tracking-tight leading-tight",
            children: [
              "pass",
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                className: "text-[#e0e0e0]",
                children: "gate",
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
            className: "font-kr text-sm text-[#a0a0a0] mt-3",
            children: "입시 면접 연습 · AI 면접관",
          }),
        ],
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
        className: "w-full max-w-md pixel-box p-6 md:p-8 space-y-5",
        children: [
          mode === "choose" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              import_jsx_runtime.Fragment,
              {
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PanelTitle, {
                    icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Gamepad, {
                      className: "w-5 h-5",
                    }),
                    text: "시작하기",
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                    onClick: () => {
                      playClick();
                      setMode("signup");
                      setError(null);
                    },
                    className:
                      "pixel-btn-primary w-full py-3 flex items-center justify-center gap-2 text-sm",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserPlus, {
                        className: "w-4 h-4",
                      }),
                      "아이디 만들고 시작하기",
                    ],
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                    onClick: () => {
                      playClick();
                      setMode("signin");
                      setError(null);
                    },
                    className:
                      "pixel-btn w-full py-3 flex items-center justify-center gap-2 text-sm",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, {
                        className: "w-4 h-4",
                      }),
                      "기존 아이디로 로그인",
                    ],
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                    className: "border-t-2 border-[#333] pt-4 mt-2",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                        onClick: () => {
                          playClick();
                          onGuest();
                        },
                        className:
                          "w-full text-sm text-[#a0a0a0] hover:text-[#e0e0e0] font-kr py-2 transition-colors",
                        children: "게스트로 바로 시작하기 →",
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                        className:
                          "text-[10px] text-[#707070] text-center mt-1 font-kr",
                        children:
                          "게스트는 기본 평가만 제공되며, 계정을 만들면 AI 상세 피드백까지 모두 이용할 수 있어요.",
                      }),
                    ],
                  }),
                ],
              },
            ),
          mode === "signin" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
              className: "space-y-4",
              onSubmit: (e) => {
                e.preventDefault();
                handleLogin();
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PanelTitle, {
                  icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogIn, {
                    className: "w-5 h-5",
                  }),
                  text: "로그인",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                  className: "block",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-xs font-kr text-[#a0a0a0]",
                      children: "아이디",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                      value: username,
                      onChange: (e) => setUsername(e.target.value),
                      className:
                        "pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm",
                      autoComplete: "username",
                      placeholder: "영문 소문자·숫자·밑줄 3자 이상",
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                  className: "block",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-xs font-kr text-[#a0a0a0]",
                      children: "비밀번호",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                      type: "password",
                      value: password,
                      onChange: (e) => setPassword(e.target.value),
                      className:
                        "pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm",
                      autoComplete: "current-password",
                      placeholder: "6자 이상",
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                  type: "submit",
                  disabled: loading,
                  className:
                    "pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2",
                  children: loading
                    ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                        LoaderCircle,
                        { className: "w-4 h-4 animate-pixel-blink" },
                      )
                    : "로그인",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                  type: "button",
                  onClick: () => {
                    playClick();
                    setMode("choose");
                    setError(null);
                  },
                  className:
                    "w-full text-xs text-[#909090] hover:text-[#c0c0c0] font-kr py-1",
                  children: "← 뒤로",
                }),
              ],
            }),
          mode === "signup" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
              className: "space-y-4",
              onSubmit: (e) => {
                e.preventDefault();
                handleSignup();
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PanelTitle, {
                  icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UserPlus, {
                    className: "w-5 h-5",
                  }),
                  text: "계정 만들기",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                  className: "block",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-xs font-kr text-[#a0a0a0]",
                      children: "아이디",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                      value: username,
                      onChange: (e) => setUsername(e.target.value),
                      className:
                        "pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm",
                      autoComplete: "username",
                      placeholder: "영문 소문자·숫자·밑줄 3~20자",
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                  className: "block",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-xs font-kr text-[#a0a0a0]",
                      children: "비밀번호",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                      type: "password",
                      value: password,
                      onChange: (e) => setPassword(e.target.value),
                      className:
                        "pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm",
                      autoComplete: "new-password",
                      placeholder: "6자 이상",
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                  className: "block",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-xs font-kr text-[#a0a0a0]",
                      children: "비밀번호 확인",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                      type: "password",
                      value: confirm,
                      onChange: (e) => setConfirm(e.target.value),
                      className:
                        "pixel-input w-full px-3 py-2.5 mt-1 font-kr text-sm",
                      autoComplete: "new-password",
                      placeholder: "비밀번호 재입력",
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                  type: "submit",
                  disabled: loading,
                  className:
                    "pixel-btn-primary w-full py-3 text-sm flex items-center justify-center gap-2",
                  children: loading
                    ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                        LoaderCircle,
                        { className: "w-4 h-4 animate-pixel-blink" },
                      )
                    : "계정 만들고 시작",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                  type: "button",
                  onClick: () => {
                    playClick();
                    setMode("choose");
                    setError(null);
                  },
                  className:
                    "w-full text-xs text-[#909090] hover:text-[#c0c0c0] font-kr py-1",
                  children: "← 뒤로",
                }),
              ],
            }),
          error &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 border-[#ff4757] bg-[#ff4757]/10 text-[#ff8a93] px-3 py-2 text-sm font-kr flex items-center gap-2",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
                  className: "w-4 h-4 shrink-0",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                  children: error,
                }),
              ],
            }),
        ],
      }),
    ],
  });
}
function PanelTitle({ icon, text }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "flex items-center gap-2 pb-1",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
        className: "text-[#ffd700]",
        children: icon,
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
        className: "font-pixel text-sm text-[#ffd700]",
        children: text,
      }),
    ],
  });
}
//#endregion
//#region src/lib/passgate/types.ts
var LEVELS = [
  {
    id: "high",
    label: "고등학교",
    subtitle: "고교 입학 면접",
    description: "중학교 생기부·자소서 기반, 학습태도·인성·가치관 중심",
  },
  {
    id: "univ",
    label: "대학교",
    subtitle: "대학 입학 면접",
    description: "고교 생기부·자소서 기반, 전공 적합성·학업 계획·인성",
  },
];
//#endregion
//#region src/lib/passgate/pdf.ts
async function extractPdfText(file) {
  const pdfjsLib = await __vitePreload(
    () => import("./pdf-xDL6sYGW.js"),
    __vite__mapDeps([0, 1]),
  );
  const workerSrc = (
    await __vitePreload(async () => {
      const { default: __vite_default__ } =
        await import("./pdf.worker.min-BDqvoJpD.js");
      return { default: __vite_default__ };
    }, [])
  ).default;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc;
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const parts = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const text = (await (await pdf.getPage(i)).getTextContent()).items
      .map((it) => ("str" in it ? it.str : ""))
      .join(" ");
    parts.push(text.trim());
  }
  return parts.filter(Boolean).join("\n\n");
}
//#endregion
//#region src/lib/interview.functions.ts
var aiQuestions = createServerFn({ method: "POST" }).handler(
  createClientRpc(
    "c55bb6ae03a64347b826e8527cab8b437cc96397df2d70c9725eeaa54c629c17",
  ),
);
var aiInterruptCheck = createServerFn({ method: "POST" }).handler(
  createClientRpc(
    "20109de063d324394dd6f31045efac96e9e9795d92c378890e9bca1a0c530f81",
  ),
);
var aiFollowUp = createServerFn({ method: "POST" }).handler(
  createClientRpc(
    "876940f2e686f22dec26f96d4bd2ba098e2f6522ff6060d5c90e92e02656798c",
  ),
);
var aiFeedback = createServerFn({ method: "POST" }).handler(
  createClientRpc(
    "325c253c01514fd937c56db012b2e0d8964e2f5f7deba8718a61724a18453988",
  ),
);
var interviewerVoice = createServerFn({ method: "POST" }).handler(
  createClientRpc(
    "eeeb59c29654e4a0d12cf2827b738381146f98e626af7ec47883a437874b0ae4",
  ),
);
//#endregion
//#region src/lib/passgate/speech.ts
/**
 * Speech synthesis (Gemini TTS with immediate browser SpeechSynthesis fallback when no API key)
 * and Speech Recognition (browser Web Speech API).
 */
function pickKoreanVoice() {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const ko = window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang?.toLowerCase().startsWith("ko"));
  if (ko.length === 0) return null;
  return (
    (ko.find((v) => /female|여|woman|yuna|sora/i.test(v.name)) ||
      ko.find((v) => v.name.toLowerCase().includes("google")) ||
      ko[0]) ??
    null
  );
}
function ttsSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}
var cachedVoice = null;
var warmed = false;
var serverVoiceUnavailable = false;
var browserUtteranceTimer = null;
function warmVoices() {
  if (warmed || !ttsSupported()) return;
  warmed = true;
  const load = () => {
    cachedVoice = pickKoreanVoice();
  };
  load();
  if (!cachedVoice) window.speechSynthesis.onvoiceschanged = load;
}
var voiceCache = /* @__PURE__ */ new Map();
var currentAudio = null;
/** Fetch Gemini TTS audio (cached). Immediately returns null if server has no API key. */
function preloadVoice(text) {
  if (serverVoiceUnavailable) return Promise.resolve(null);
  const key = text.trim();
  if (!key) return Promise.resolve(null);
  let p = voiceCache.get(key);
  if (!p) {
    p = interviewerVoice({ data: { text: key.slice(0, 500) } })
      .then((r) => {
        if (r.error === "unavailable") {
          serverVoiceUnavailable = true;
          return null;
        }
        if (!r.audio) return null;
        const bytes = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
        return URL.createObjectURL(
          new Blob([bytes], { type: r.mime || "audio/wav" }),
        );
      })
      .catch(() => null);
    voiceCache.set(key, p);
  }
  return p;
}
function clearBrowserTimer() {
  if (browserUtteranceTimer !== null) {
    window.clearTimeout(browserUtteranceTimer);
    browserUtteranceTimer = null;
  }
}
function browserSpeak(text, opts, isCancelled) {
  const synth = window.speechSynthesis;
  synth.cancel();
  clearBrowserTimer();
  let finished = false;
  const done = (isErr = false, errEvent) => {
    if (finished || isCancelled()) return;
    finished = true;
    clearBrowserTimer();
    if (isErr && errEvent) opts.onError?.(errEvent);
    else opts.onEnd?.();
  };
  const u = new SpeechSynthesisUtterance(text);
  const voice = cachedVoice ?? pickKoreanVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else u.lang = "ko-KR";
  u.pitch = 0.96;
  u.rate = 1.02;
  u.volume = 1;
  u.onstart = () => {
    if (!isCancelled()) opts.onStart?.();
  };
  u.onend = () => done(false);
  u.onerror = (e) => done(true, e);
  const maxWaitMs = Math.min(18e3, Math.max(3500, text.length * 140));
  browserUtteranceTimer = window.setTimeout(() => done(false), maxWaitMs);
  try {
    opts.onStart?.();
    synth.speak(u);
  } catch {
    done(false);
  }
}
function speak(text, opts = {}) {
  if (typeof window === "undefined" || !text.trim()) {
    opts.onEnd?.();
    return { cancel: () => {} };
  }
  let cancelled = false;
  const isCancelled = () => cancelled;
  stopSpeaking();
  const playBrowserOrEnd = () => {
    if (cancelled) return;
    if (ttsSupported()) browserSpeak(text, opts, isCancelled);
    else opts.onEnd?.();
  };
  if (serverVoiceUnavailable) {
    playBrowserOrEnd();
    return {
      cancel: () => {
        cancelled = true;
        stopSpeaking();
      },
    };
  }
  preloadVoice(text).then((url) => {
    if (cancelled) return;
    if (!url) {
      playBrowserOrEnd();
      return;
    }
    const audio = new Audio(url);
    currentAudio = audio;
    audio.onplay = () => opts.onStart?.();
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      opts.onEnd?.();
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      playBrowserOrEnd();
    };
    audio.play().catch(() => {
      playBrowserOrEnd();
    });
  });
  return {
    cancel: () => {
      cancelled = true;
      stopSpeaking();
    },
  };
}
function stopSpeaking() {
  clearBrowserTimer();
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
  if (ttsSupported()) window.speechSynthesis.cancel();
}
function sttSupported() {
  return (
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window)
  );
}
function startRecognition(events) {
  const win = window;
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) {
    events.onError?.("not-supported");
    return null;
  }
  const rec = new Ctor();
  rec.lang = "ko-KR";
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.onresult = (e) => {
    let interim = "";
    let final = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r?.[0]) continue;
      if (r.isFinal) final += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (final) events.onResult?.(final.trim(), true);
    else if (interim) events.onResult?.(interim.trim(), false);
  };
  rec.onerror = (e) => events.onError?.(e.error || "error");
  rec.onend = () => events.onEnd?.();
  rec.onstart = () => events.onStart?.();
  try {
    rec.start();
  } catch (err) {
    events.onError?.(String(err));
    return null;
  }
  return {
    stop: () => {
      try {
        rec.stop();
      } catch {}
    },
    abort: () => {
      try {
        rec.abort();
      } catch {}
    },
  };
}
//#endregion
//#region src/components/passgate/SetupScreen.tsx
function SetupScreen({ onStart, isGuest, userEmail, onSignOut }) {
  const [level, setLevel] = (0, import_react.useState)("univ");
  const [resume, setResume] = (0, import_react.useState)("");
  const [fileName, setFileName] = (0, import_react.useState)(null);
  const [parsing, setParsing] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  const [useMic, setUseMic] = (0, import_react.useState)(true);
  const [dragOver, setDragOver] = (0, import_react.useState)(false);
  const [agreed, setAgreed] = (0, import_react.useState)(false);
  const inputRef = (0, import_react.useRef)(null);
  const micOk = sttSupported();
  const ttsOk = ttsSupported();
  const handleFile = (0, import_react.useCallback)(async (file) => {
    setError(null);
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("PDF 파일만 지원됩니다.");
      return;
    }
    setParsing(true);
    setFileName(file.name);
    try {
      const text = await extractPdfText(file);
      if (!text.trim()) {
        setError(
          "PDF에서 텍스트를 추출하지 못했습니다. 이미지 전용 PDF는 지원되지 않습니다.",
        );
        setResume("");
      } else setResume(text);
    } catch {
      setError("PDF 파일을 읽는 중 오류가 발생했습니다.");
      setResume("");
    } finally {
      setParsing(false);
    }
  }, []);
  const onDrop = (0, import_react.useCallback)(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      const f = e.dataTransfer.files?.[0];
      if (f) handleFile(f);
    },
    [handleFile],
  );
  const canStart = resume.trim().length >= 20 && !parsing && agreed;
  const start = () => {
    if (!canStart) return;
    playConfirm();
    onStart(level, resume.trim(), useMic && micOk);
    setResume("");
    setFileName(null);
    setAgreed(false);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "min-h-screen flex flex-col",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
        className:
          "border-b-2 border-[#333] bg-[#1a1a2e]/95 backdrop-blur sticky top-0 z-10",
        children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
          className:
            "max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-3",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
              className: "flex items-center gap-3",
              children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
                className: "font-pixel text-lg text-[#ffd700] tracking-tight",
                children: [
                  "pass",
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                    className: "text-[#e0e0e0]",
                    children: "gate",
                  }),
                ],
              }),
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className: "flex items-center gap-3",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                  className: `pixel-tag ${isGuest ? "border-[#707070] text-[#909090]" : "border-[#ffd700] text-[#ffd700]"}`,
                  children: isGuest ? "GUEST" : (userEmail ?? "USER"),
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                  onClick: () => {
                    playClick();
                    onSignOut();
                  },
                  className:
                    "pixel-btn px-3 py-1.5 text-xs flex items-center gap-1",
                  title: isGuest ? "게스트 종료" : "로그아웃",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LogOut, {
                      className: "w-3.5 h-3.5",
                    }),
                    isGuest ? "나가기" : "로그아웃",
                  ],
                }),
              ],
            }),
          ],
        }),
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
        className: "flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-8",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-3",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
                className:
                  "font-pixel text-2xl md:text-3xl text-[#e0e0e0] leading-tight",
                children: [
                  "면접",
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                    className: "text-[#ffd700]",
                    children: " SIMULATOR",
                  }),
                ],
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                className:
                  "font-kr text-sm text-[#a0a0a0] max-w-2xl leading-relaxed",
                children:
                  "자기소개서를 올리거나 직접 적어주세요. 면접관 AI가 한국어로 맞춤 질문을 읽어주고, 압박 타이머와 결정적 순간의 중간 끊기·꼬리질문이 진행됩니다.",
              }),
            ],
          }),
          isGuest &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 border-[#707070] bg-[#16213e]/60 px-4 py-3 flex items-start gap-2",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, {
                  className: "w-4 h-4 text-[#909090] mt-0.5 shrink-0",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-pixel text-xs text-[#a0a0a0]",
                      children: "GUEST MODE",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-kr text-xs text-[#808080] mt-1",
                      children:
                        "게스트 모드에서는 기본 평가 요약이 제공됩니다. 계정을 만들면 AI 상세 피드백을 이용할 수 있습니다.",
                    }),
                  ],
                }),
              ],
            }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-3",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StepLabel, {
                n: 1,
                title: "면접 단계 선택",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
                className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
                children: LEVELS.map((l) => {
                  const active = level === l.id;
                  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                    "button",
                    {
                      onClick: () => {
                        playClick();
                        setLevel(l.id);
                      },
                      className: `text-left p-5 transition-all ${active ? "pixel-box-accent" : "pixel-box hover:bg-[#1a1a4e]"}`,
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                          className: "flex items-center justify-between",
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                              "span",
                              {
                                className: "font-kr text-xl font-bold",
                                children: l.label,
                              },
                            ),
                            active &&
                              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                CircleCheck,
                                { className: "w-5 h-5 text-[#ffd700]" },
                              ),
                          ],
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                          className: "font-kr text-xs text-[#ffd700]/80 mt-0.5",
                          children: l.subtitle,
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                          className:
                            "font-kr text-sm text-[#909090] mt-2 leading-relaxed",
                          children: l.description,
                        }),
                      ],
                    },
                    l.id,
                  );
                }),
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-3",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StepLabel, {
                n: 2,
                title: "자기소개서 입력",
                hint: "PDF 업로드 또는 직접 작성",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                onDragOver: (e) => {
                  e.preventDefault();
                  setDragOver(true);
                },
                onDragLeave: () => setDragOver(false),
                onDrop,
                className: `pixel-box p-6 flex flex-col sm:flex-row items-center gap-4 ${dragOver ? "!border-[#ffd700]" : ""}`,
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
                    className:
                      "w-12 h-12 border-2 border-[#e0e0e0] bg-[#0f3460] flex items-center justify-center shrink-0",
                    children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                      Upload,
                      { className: "w-6 h-6 text-[#e0e0e0]" },
                    ),
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                    className: "flex-1 text-center sm:text-left",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                        className: "font-kr font-medium",
                        children: "PDF 자기소개서 업로드",
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                        className: "font-kr text-sm text-[#808080]",
                        children: "파일을 끌어다 놓거나 아래 버튼을 누르세요.",
                      }),
                    ],
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                    onClick: () => {
                      playClick();
                      inputRef.current?.click();
                    },
                    className: "pixel-btn px-4 py-2 text-xs",
                    children: "파일 선택",
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                    ref: inputRef,
                    type: "file",
                    accept: "application/pdf,.pdf",
                    className: "hidden",
                    onChange: (e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = "";
                    },
                  }),
                ],
              }),
              fileName &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  className:
                    "flex items-center gap-2 font-kr text-sm text-[#c0c0c0]",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FileText, {
                      className: "w-4 h-4 text-[#ffd700]",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "truncate max-w-xs",
                      children: fileName,
                    }),
                    parsing
                      ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                          LoaderCircle,
                          {
                            className:
                              "w-4 h-4 animate-pixel-blink text-[#a0a0a0]",
                          },
                        )
                      : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                          onClick: () => {
                            playClick();
                            setFileName(null);
                            setResume("");
                          },
                          className:
                            "ml-auto text-[#707070] hover:text-[#c0c0c0]",
                          children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                            X,
                            { className: "w-4 h-4" },
                          ),
                        }),
                  ],
                }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                className: "relative",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
                    value: resume,
                    onChange: (e) => {
                      setResume(e.target.value);
                      if (fileName) setFileName(null);
                    },
                    placeholder:
                      "또는 여기에 자기소개서를 직접 적어주세요… (최소 20자)",
                    rows: 8,
                    className:
                      "pixel-input w-full p-4 font-kr text-sm leading-relaxed resize-y scrollbar-thin",
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                    className:
                      "absolute bottom-3 right-4 text-xs text-[#606060] font-kr",
                    children: [resume.length, "자"],
                  }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-3",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StepLabel, {
                n: 3,
                title: "답변 방식",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                className: "pixel-box p-4 space-y-3",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                    onClick: () => {
                      playClick();
                      setUseMic(true);
                    },
                    className: `w-full flex items-center gap-3 p-3 border-2 transition-colors ${useMic ? "border-[#ffd700] bg-[#ffd700]/10" : "border-[#333] hover:border-[#555]"}`,
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
                        className: `w-5 h-5 ${useMic ? "text-[#ffd700]" : "text-[#707070]"}`,
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                        className: "text-left",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                            className: "font-kr text-sm font-medium",
                            children: "마이크 음성 답변",
                          }),
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                            className: "font-kr text-xs text-[#808080]",
                            children:
                              "말하는 것이 텍스트로 변환되어 표시됩니다. (생각 5초 · 침묵 12초)",
                          }),
                        ],
                      }),
                      !micOk &&
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                          className:
                            "ml-auto text-xs text-[#ff4757] flex items-center gap-1 font-kr",
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                              TriangleAlert,
                              { className: "w-3.5 h-3.5" },
                            ),
                            " 지원 안 됨",
                          ],
                        }),
                    ],
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                    onClick: () => {
                      playClick();
                      setUseMic(false);
                    },
                    className: `w-full flex items-center gap-3 p-3 border-2 transition-colors ${!useMic ? "border-[#ffd700] bg-[#ffd700]/10" : "border-[#333] hover:border-[#555]"}`,
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MicOff, {
                        className: `w-5 h-5 ${!useMic ? "text-[#ffd700]" : "text-[#707070]"}`,
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                        className: "text-left",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                            className: "font-kr text-sm font-medium",
                            children:
                              "키보드 직접 입력 (여유 시간 + 타이핑 이펙트)",
                          }),
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                            className: "font-kr text-xs text-[#808080]",
                            children:
                              "마이크 없이 타자로 작성하며, 더 긴 생각/입력 시간(8초·28초)과 타건 이펙트가 적용됩니다.",
                          }),
                        ],
                      }),
                    ],
                  }),
                  !ttsOk &&
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                      className:
                        "text-xs text-[#ffd700]/70 flex items-center gap-1.5 pt-1 font-kr",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                          TriangleAlert,
                          { className: "w-3.5 h-3.5" },
                        ),
                        "이 브라우저는 음성 출력을 지원하지 않아 질문이 화면으로만 표시됩니다.",
                      ],
                    }),
                ],
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-3",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StepLabel, {
                n: 4,
                title: "개인정보 이용 동의",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                className:
                  "pixel-box p-4 space-y-3 font-kr text-xs text-[#b0b0b0] leading-relaxed",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
                    className: "list-disc pl-5 space-y-1",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
                        children:
                          "수집 항목: 자기소개서 내용, 면접 중 음성·텍스트 답변",
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
                        children:
                          "이용 목적: 맞춤 면접 질문 생성, 꼬리질문, 답변 피드백",
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
                        children:
                          "보관 기간: 면접 세션이 종료되면 자기소개서와 답변 기록은 별도 DB에 저장하지 않고 즉시 파기됩니다.",
                      }),
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
                        children:
                          "동의하지 않을 수 있지만, 동의하지 않으면 면접을 시작할 수 없습니다.",
                      }),
                    ],
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
                    className:
                      "flex items-center gap-2 text-sm text-[#e0e0e0] cursor-pointer",
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
                        type: "checkbox",
                        checked: agreed,
                        onChange: (e) => {
                          playClick();
                          setAgreed(e.target.checked);
                        },
                        className: "w-4 h-4 accent-[#ffd700]",
                      }),
                      "위 내용을 확인했고 개인정보 이용에 동의합니다.",
                    ],
                  }),
                ],
              }),
            ],
          }),
          error &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 border-[#ff4757] bg-[#ff4757]/10 text-[#ff8a93] px-4 py-3 text-sm flex items-center gap-2 font-kr",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
                  className: "w-4 h-4 shrink-0",
                }),
                error,
              ],
            }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "flex flex-col sm:flex-row items-center gap-3 pb-12",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                onClick: start,
                disabled: !canStart,
                className:
                  "pixel-btn-primary w-full sm:w-auto px-8 py-3.5 text-sm",
                children: "▶ 면접 시작",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                className: "font-kr text-xs text-[#707070]",
                children:
                  "자기소개서를 20자 이상 입력하고 개인정보 이용에 동의해야 시작할 수 있습니다.",
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function StepLabel({ n, title, hint }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "flex items-center gap-3",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
        className:
          "w-7 h-7 border-2 border-[#ffd700] bg-[#0f3460] text-[#ffd700] font-pixel text-xs flex items-center justify-center",
        children: n,
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
        className: "font-kr text-lg font-bold",
        children: title,
      }),
      hint &&
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
          className: "font-kr text-sm text-[#707070]",
          children: ["· ", hint],
        }),
    ],
  });
}
//#endregion
//#region src/lib/passgate/analyzer.ts
/**
 * Korean text analyzer — pure browser-side, no API.
 * Extracts meaningful keywords from a 자기소개서, categorizes them into
 * activity / value / academic / conflict / leadership themes, and scores
 * answer quality by length, structure, and keyword coverage.
 */
var STOPWORDS = /* @__PURE__ */ new Set([
  "저는",
  "저의",
  "저를",
  "저에게",
  "제가",
  "제",
  "나는",
  "내",
  "나를",
  "그리고",
  "그러나",
  "하지만",
  "그래서",
  "그래도",
  "그",
  "그런",
  "그렇게",
  "또한",
  "또",
  "및",
  "등",
  "등의",
  "이",
  "그",
  "저",
  "것",
  "수",
  "때",
  "때문",
  "때문에",
  "대해",
  "대한",
  "대한해",
  "위해",
  "위한",
  "위하여",
  "통해",
  "통하여",
  "통한",
  "대로",
  "처럼",
  "같이",
  "정도",
  "무렵",
  "즈음",
  "까지",
  "부터",
  "에서",
  "에게서",
  "한테",
  "한테서",
  "으로",
  "로",
  "로서",
  "로써",
  "에",
  "에게",
  "의",
  "를",
  "을",
  "가",
  "이",
  "은",
  "는",
  "도",
  "만",
  "까지",
  "마저",
  "조차",
  "야말로",
  "이야말로",
  "하며",
  "하면서",
  "하면서도",
  "하다",
  "한다",
  "했다",
  "하였다",
  "합니다",
  "했습니다",
  "하는",
  "하던",
  "하였던",
  "했던",
  "함",
  "함에",
  "일",
  "때",
  "때문에",
  "경우",
  "경우에",
  "경우에는",
  "경우도",
  "경우에는",
  "것을",
  "것이",
  "것은",
  "것도",
  "것 같",
  "것 같아",
  "것 같습니다",
  "것 같습니다만",
  "있다",
  "있었다",
  "있는",
  "있었던",
  "있으며",
  "있어",
  "있어서",
  "없다",
  "없었다",
  "없는",
  "없으며",
  "없어",
  "없어서",
  "되다",
  "되었다",
  "된",
  "되는",
  "되며",
  "되어",
  "되어서",
  "아니다",
  "아니라",
  "아닌",
  "아니며",
  "같다",
  "같은",
  "같았",
  "같으면",
  "보다",
  "보다도",
  "보다는",
  "같이",
  "이렇게",
  "저렇게",
  "그렇게",
  "어떻게",
  "어떤",
  "무엇",
  "무슨",
  "어느",
  "누구",
  "누가",
  "어디",
  "언제",
  "왜",
  "어떻",
  "이",
  "그",
  "저",
  "더",
  "덜",
  "매우",
  "정말",
  "진짜",
  "너무",
  "아주",
  "꽤",
  "좀",
  "조금",
  "많이",
  "많은",
  "많았",
  "적은",
  "적다",
  "적었",
  "한",
  "두",
  "세",
  "네",
  "이러한",
  "저러한",
  "그러한",
  "이런",
  "저런",
  "그런",
  "본인",
  "자신",
  "우리",
  "우리의",
  "저희",
  "저희의",
  "당시",
  "당시에",
  "그당시",
  "당시의",
  "이후",
  "이후에",
  "이후로",
  "이전",
  "이전에",
  "이전으로",
  "현재",
  "지금",
  "오늘",
  "내일",
  "어제",
  "그저께",
  "미래",
  "과거",
  "최근",
  "최근에",
  "항상",
  "자주",
  "가끔",
  "때때로",
  "종종",
  "매번",
  "이번",
  "다음",
  "이전",
]);
var THEME_LABELS = {
  activity: "활동",
  leadership: "리더십",
  conflict: "갈등 해결",
  value: "가치관",
  academic: "학업",
  creativity: "창의성",
  service: "봉사",
  failure: "실패 극복",
  career: "진로",
};
var THEME_KEYWORDS = {
  activity: [
    "동아리",
    "활동",
    "참여",
    "프로젝트",
    "발표",
    "공연",
    "전시",
    "대회",
    "행사",
    "모임",
    "소모임",
    "준비",
    "기획",
    "진행",
    "운영",
    "참가",
    "캠프",
    "탐방",
    "체험",
    "체험학습",
    "수학여행",
    "현장체험",
  ],
  leadership: [
    "회장",
    "부회장",
    "대표",
    "리더",
    "팀장",
    "반장",
    "임원",
    "위원장",
    "학급",
    "학생회",
    "간사",
    "총무",
    "기장",
    "모집",
    "이끌",
    "이끌며",
    "조율",
    "조율하",
    "이끌고",
    "이끌었",
    "조직",
    "조직하",
  ],
  conflict: [
    "갈등",
    "충돌",
    "싸움",
    "다툼",
    "오해",
    "다투",
    "대립",
    "의견 차이",
    "의견충돌",
    "불화",
    "마찰",
    "갈등을",
    "해결",
    "중재",
    "화해",
    "사과",
    "대화로",
    "대화를",
    "타협",
    "양보",
    "설득",
  ],
  value: [
    "가치",
    "가치관",
    "신념",
    "믿음",
    "철학",
    "원칙",
    "태도",
    "마음가짐",
    "인생관",
    "세상을",
    "세상에",
    "삶을",
    "삶에",
    "중요하다고",
    "중요하게",
    "생각하",
    "느끼",
    "깨달",
    "배움",
    "교훈",
    "교훈을",
    "깨달음",
  ],
  academic: [
    "공부",
    "학습",
    "과목",
    "수업",
    "성적",
    "점수",
    "시험",
    "중간고사",
    "기말고사",
    "모의고사",
    "탐구",
    "과제",
    "리포트",
    "발표",
    "독서",
    "독서를",
    "읽고",
    "읽은",
    "분석",
    "토론",
    "실험",
    "연구",
    "논문",
    "논리",
    "논리적",
    "비판",
    "비판적",
    "사고",
    "사고력",
  ],
  creativity: [
    "창의",
    "창의력",
    "창의적",
    "아이디어",
    "아이디어를",
    "새롭게",
    "새로운",
    "독창",
    "독창적",
    "기획",
    "기획하",
    "디자인",
    "만들",
    "만들었",
    "창작",
    "발명",
    "개발",
    "개발하",
    "구상",
    "구상하",
    "혁신",
  ],
  service: [
    "봉사",
    "봉사활동",
    "자원봉사",
    "기부",
    "헌혈",
    "도움",
    "도와",
    "도왔",
    "봉사를",
    "봉사하",
    "기부금",
    "모금",
    "캠페인",
    "연대",
    "나눔",
    "나누",
    "봉사단",
    "자원봉사자",
  ],
  failure: [
    "실패",
    "실패를",
    "실패하",
    "실패했",
    "좌절",
    "좌절을",
    "좌절하",
    "실수",
    "실수를",
    "실수하",
    "실수했",
    "포기",
    "포기하",
    "포기했",
    "어려움",
    "어려웠",
    "힘들",
    "힘들었",
    "극복",
    "극복하",
    "극복했",
    "다시",
    "다시 일어",
    "되짚",
    "반성",
    "반성하",
  ],
  career: [
    "진로",
    "진로를",
    "꿈",
    "꿈을",
    "장래",
    "희망",
    "목표",
    "목표를",
    "비전",
    "계획",
    "계획을",
    "전공",
    "전공을",
    "학과",
    "학과를",
    "직업",
    "되고",
    "되고싶",
    "되고 싶",
    "꿈꾸",
    "꿈꿨",
    "살고",
  ],
};
var MAJOR_HINTS = [
  {
    kw: "컴퓨터",
    label: "컴퓨터·IT",
  },
  {
    kw: "소프트웨어",
    label: "소프트웨어",
  },
  {
    kw: "코딩",
    label: "소프트웨어",
  },
  {
    kw: "프로그래밍",
    label: "소프트웨어",
  },
  {
    kw: "의학",
    label: "의학",
  },
  {
    kw: "의사",
    label: "의학",
  },
  {
    kw: "간호",
    label: "간호",
  },
  {
    kw: "약학",
    label: "약학",
  },
  {
    kw: "법",
    label: "법학",
  },
  {
    kw: "법학",
    label: "법학",
  },
  {
    kw: "경영",
    label: "경영",
  },
  {
    kw: "경제",
    label: "경제",
  },
  {
    kw: "무역",
    label: "무역",
  },
  {
    kw: "교육",
    label: "교육",
  },
  {
    kw: "교사",
    label: "교육",
  },
  {
    kw: "심리",
    label: "심리",
  },
  {
    kw: "사회",
    label: "사회과학",
  },
  {
    kw: "정치",
    label: "정치외교",
  },
  {
    kw: "언론",
    label: "언론정보",
  },
  {
    kw: "물리",
    label: "물리",
  },
  {
    kw: "화학",
    label: "화학",
  },
  {
    kw: "생물",
    label: "생명과학",
  },
  {
    kw: "수학",
    label: "수학",
  },
  {
    kw: "통계",
    label: "통계",
  },
  {
    kw: "건축",
    label: "건축",
  },
  {
    kw: "토목",
    label: "토목",
  },
  {
    kw: "기계",
    label: "기계공학",
  },
  {
    kw: "전자",
    label: "전자공학",
  },
  {
    kw: "전기",
    label: "전기공학",
  },
  {
    kw: "디자인",
    label: "디자인",
  },
  {
    kw: "미술",
    label: "미술",
  },
  {
    kw: "음악",
    label: "음악",
  },
  {
    kw: "체육",
    label: "체육",
  },
  {
    kw: "문학",
    label: "문학",
  },
  {
    kw: "문화",
    label: "문화콘텐츠",
  },
  {
    kw: "역사",
    label: "역사",
  },
  {
    kw: "철학",
    label: "철학",
  },
  {
    kw: "외교",
    label: "외교",
  },
  {
    kw: "국제",
    label: "국제학",
  },
  {
    kw: "환경",
    label: "환경",
  },
  {
    kw: "에너지",
    label: "에너지",
  },
  {
    kw: "바이오",
    label: "바이오",
  },
  {
    kw: "생명",
    label: "생명과학",
  },
];
/**
 * Korean text needs morpheme-ish splitting. We don't have a morphological
 * analyzer, so we use a heuristic: split on whitespace and punctuation,
 * then strip common suffixes/particles from each token to get a stem.
 */
var SUFFIXES = [
  "에서는",
  "에서도",
  "에서의",
  "에서",
  "으로는",
  "으로도",
  "으로의",
  "으로",
  "에서부터",
  "로서는",
  "로서도",
  "로서의",
  "로서",
  "로써",
  "로는",
  "로도",
  "로의",
  "에서",
  "에게는",
  "에게도",
  "에게",
  "한테는",
  "한테도",
  "한테",
  "하고는",
  "하고도",
  "하고",
  "하며는",
  "하며도",
  "하며",
  "하면서도",
  "하면서",
  "하다가",
  "하다면",
  "하더라도",
  "한다면",
  "한다면",
  "합니다만",
  "합니다",
  "했습니다",
  "했다가",
  "했다면",
  "했더라도",
  "하였습니다",
  "하였다",
  "하였던",
  "하였음",
  "했음",
  "했었",
  "하겠",
  "하겠다",
  "하겠습니다",
  "할",
  "할수",
  "할 수",
  "하는",
  "하던",
  "했던",
  "하려",
  "하려고",
  "하려면",
  "하기에",
  "하기",
  "하러",
  "하러가",
  "하며서",
  "하며",
  "한다는",
  "했다는",
  "하였다는",
  "하다는",
  "들을",
  "들에",
  "들로",
  "들과",
  "들에게",
  "들",
  "에서",
  "에서의",
  "에서는",
  "에서도",
  "의",
  "에",
  "에게",
  "에서",
  "로",
  "으로",
  "와",
  "과",
  "를",
  "을",
  "가",
  "이",
  "은",
  "는",
  "도",
  "만",
  "까지",
  "부터",
  "마저",
  "조차",
  "처럼",
  "같이",
  "보다",
  "마다",
  "마저",
  "이나",
  "나",
  "이며",
  "며",
  "이고",
  "고",
  "이며",
  "며",
  "했",
  "하",
  "함",
  "함",
  "됨",
  "임",
];
function stemize(token) {
  let t = token.trim();
  if (!t) return "";
  t = t.replace(/[.,!?;:·…""''「」『』()()\[\]{}<>\-–—~*&^%$#@]+$/g, "");
  t = t.replace(/^[.,!?;:·…""''「」『』()()\[\]{}<>\-–—~*&^%$#@]+/g, "");
  if (!t) return "";
  for (const s of SUFFIXES)
    if (s.length >= 2 && t.length > s.length && t.endsWith(s)) {
      const stem = t.slice(0, t.length - s.length);
      if (stem.length >= 2) return stem;
    }
  return t;
}
function tokenize(text) {
  const raw = text
    .replace(/\s+/g, " ")
    .split(/[\s,.•·…]+/)
    .map((w) => w.trim())
    .filter(Boolean);
  const stems = [];
  for (const w of raw) {
    const s = stemize(w);
    if (s.length >= 2 && !STOPWORDS.has(s) && !STOPWORDS.has(w)) stems.push(s);
  }
  return stems;
}
function analyzeText(text) {
  const clean = text.replace(/\s+/g, " ").trim();
  const sentences = clean
    .split(/[.!?。！？\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4);
  const stems = tokenize(clean);
  const freq = /* @__PURE__ */ new Map();
  for (const s of stems) freq.set(s, (freq.get(s) ?? 0) + 1);
  const stemThemes = /* @__PURE__ */ new Map();
  for (const [theme, kws] of Object.entries(THEME_KEYWORDS))
    for (const kw of kws)
      for (const stem of freq.keys())
        if (stem.includes(kw) || kw.includes(stem)) {
          const arr = stemThemes.get(stem) ?? [];
          if (!arr.includes(theme)) arr.push(theme);
          stemThemes.set(stem, arr);
        }
  const keywords = Array.from(freq.entries())
    .map(([word, count]) => ({
      word,
      count,
      themes: stemThemes.get(word) ?? [],
    }))
    .filter((k) => k.count >= 1 && k.word.length >= 2)
    .sort((a, b) => b.count - a.count || b.word.length - a.word.length)
    .slice(0, 40);
  const themeScore = /* @__PURE__ */ new Map();
  for (const k of keywords)
    for (const t of k.themes)
      themeScore.set(t, (themeScore.get(t) ?? 0) + k.count);
  const themes = Array.from(themeScore.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);
  const majorHints = [];
  for (const m of MAJOR_HINTS)
    if (clean.includes(m.kw) && !majorHints.includes(m.label))
      majorHints.push(m.label);
  return {
    keywords,
    themes,
    majorHints,
    sentences,
    stats: {
      charCount: clean.replace(/\s/g, "").length,
      sentenceCount: sentences.length,
      avgSentenceLen:
        sentences.length === 0
          ? 0
          : Math.round(
              sentences.reduce((s, x) => s + x.length, 0) / sentences.length,
            ),
    },
  };
}
/**
 * Score a user answer against the question and (optionally) the resume.
 * Pure heuristic — no LLM. Designed to feel fair and give useful signal.
 */
function scoreAnswer(answer, question, resumeAnalysis) {
  const issues = [];
  const clean = answer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  const answerStems = new Set(tokenize(clean));
  const questionStems = new Set(tokenize(question));
  let content = 40;
  if (charCount === 0) content = 0;
  else {
    let qOverlap = 0;
    questionStems.forEach((s) => {
      if (answerStems.has(s)) qOverlap += 1;
    });
    const qRatio = questionStems.size
      ? Math.min(1, qOverlap / Math.max(3, questionStems.size * 0.4))
      : 0.3;
    let themeHits = 0;
    if (resumeAnalysis) {
      for (const kw of resumeAnalysis.keywords.slice(0, 15))
        if (answerStems.has(kw.word)) themeHits += 1;
    }
    const themeRatio = resumeAnalysis ? Math.min(1, themeHits / 5) : 0.3;
    content = Math.round(30 + qRatio * 35 + themeRatio * 35);
    if (qOverlap === 0)
      issues.push("질문의 핵심 단어가 답변에 거의 보이지 않습니다.");
    if (resumeAnalysis && themeHits === 0)
      issues.push("자기소개서의 경험이 답변에 연결되지 않았습니다.");
  }
  let clarity = 40;
  if (charCount === 0) clarity = 0;
  else {
    const sentences = clean
      .split(/[.!?。！？]+/)
      .filter((s) => s.trim().length >= 5);
    const lenScore =
      charCount < 20
        ? 15
        : charCount < 60
          ? 35
          : charCount < 150
            ? 60
            : charCount < 400
              ? 85
              : 75;
    const structScore =
      sentences.length === 0
        ? 10
        : sentences.length === 1
          ? 45
          : Math.min(90, 45 + sentences.length * 12);
    clarity = Math.round(lenScore * 0.55 + structScore * 0.45);
    if (charCount < 30)
      issues.push("답변이 너무 짧습니다. 구체적 예시를 더해 보세요.");
    if (charCount > 500)
      issues.push("답변이 다소 깁니다. 핵심을 먼저 말하는 것이 좋습니다.");
    if (sentences.length <= 1 && charCount > 40)
      issues.push("문장이 한두 개로 끝났습니다. 구조를 나누어 말해 보세요.");
  }
  let attitude = 40;
  if (charCount === 0) attitude = 0;
  else {
    const reflection = [
      "배웠",
      "깨달",
      "느꼈",
      "깨달았",
      "배운점",
      "배운 점",
      "느낀점",
      "느낀 점",
      "반성",
      "되짚",
      "생각하",
      "느끼",
      "깨닫",
    ];
    const specifics = [
      "예를",
      "예를들면",
      "예를 들면",
      "구체적",
      "구체적으로",
      "예컨대",
      "예시",
      "사례",
      "경우",
      "상황",
      "당시",
      "그때",
      "그당시",
      "예를",
    ];
    const confident = [
      "저는",
      "제가",
      "확신",
      "자신",
      "있다고",
      "말씀드",
      "생각합니다",
      "믿습니다",
      "확신합니다",
    ];
    const hedging = [
      "글쎄",
      "잘모르",
      "잘 모르",
      "그냥",
      "별로",
      "모르겠",
      "또래와비슷",
    ];
    let r = 0,
      sp = 0,
      c = 0,
      h = 0;
    for (const w of reflection) if (clean.includes(w)) r++;
    for (const w of specifics) if (clean.includes(w)) sp++;
    for (const w of confident) if (clean.includes(w)) c++;
    for (const w of hedging) if (clean.includes(w)) h++;
    attitude = Math.round(35 + r * 12 + sp * 10 + c * 6 - h * 12);
    attitude = Math.max(10, Math.min(95, attitude));
    if (r === 0) issues.push("활동에서 무엇을 배웠는지 정리해 보세요.");
    if (sp === 0 && charCount > 40)
      issues.push(
        "구체적 사례나 상황을 하나 이상 덧붙이면 설득력이 올라갑니다.",
      );
    if (h > 0)
      issues.push(
        '회피성 표현("글쎄", "잘 모르겠다" 등)이 보입니다. 단호하게 말해 보세요.',
      );
  }
  const total = Math.round(content * 0.4 + clarity * 0.3 + attitude * 0.3);
  const aStems = tokenize(clean);
  const aFreq = /* @__PURE__ */ new Map();
  for (const s of aStems) aFreq.set(s, (aFreq.get(s) ?? 0) + 1);
  const answerKeywords = Array.from(aFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
  return {
    content: Math.max(0, Math.min(100, content)),
    clarity: Math.max(0, Math.min(100, clarity)),
    attitude: Math.max(0, Math.min(100, attitude)),
    total: Math.max(0, Math.min(100, total)),
    keywords: answerKeywords,
    issues,
  };
}
//#endregion
//#region src/lib/passgate/localAi.ts
var TEMPLATES = [
  {
    difficulty: "warmup",
    build: (_a, level) =>
      level === "high"
        ? "자기소개서에 쓴 내용으로 본인을 한 번 더 간략히 소개해 보세요."
        : "자기소개서를 바탕으로, 본인을 1분 이내로 소개해 보십시오.",
  },
  {
    difficulty: "warmup",
    build: (a, level) => {
      if (a.majorHints.length === 0) return null;
      const m = a.majorHints[0];
      return level === "high"
        ? `${m} 분야에 관심을 가지게 된 계기가 무엇입니까?`
        : `본인이 지원한 ${m} 전공을 선택하게 된 직접적인 계기는 무엇입니까?`;
    },
  },
  {
    difficulty: "warmup",
    build: (_a, level) =>
      level === "high"
        ? "우리 학교를 지원하게 된 가장 큰 이유는 무엇입니까?"
        : "우리 학교·학과를 지원하게 된 가장 큰 이유는 무엇입니까?",
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      const actKw = a.keywords.find((k) => k.themes.includes("activity"));
      if (!actKw) return null;
      return `자기소개서에 적으신 "${actKw.word}" 관련 활동에서, 본인이 구체적으로 어떤 역할을 했는지 설명하십시오.`;
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("leadership")) return null;
      return "자소서에 리더로서 이끌었던 경험이 보입니다. 그 상황에서 가장 판단이 어려웠던 순간은 언제였으며, 어떻게 결정했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("conflict")) return null;
      return "자기소개서에 언급된 갈등 상황에서, 상대방의 입장은 어떠했으며 본인은 그것을 어떻게 이해하려 노력했습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("value")) return null;
      return "자소서에 적으신 가치관이나 신념을, 실제 행동으로 옮긴 구체적 사례 하나를 말씀해 주십시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("academic")) return null;
      return level === "high"
        ? "가장 몰입했던 학습 경험이 있다면, 그 과정에서 겪은 어려움과 극복 방법을 말하시오."
        : "고등학교 때 가장 몰입했던 학습 경험을 말하고, 그것이 본인 전공 적합성과 어떻게 연결되는지 설명하시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("creativity")) return null;
      return "자소서의 창의적 활동 중, 기존 방식과 달리 시도했던 점이 있다면 그 아이디어가 어떻게 현실로 이어졌는지 설명하시오.";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("service")) return null;
      return "봉사·나눔 활동을 통해 본인이 변화한 점이 있다면, 그것이 일상에 어떻게 이어지고 있습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, _level) => {
      if (!a.themes.includes("failure")) return null;
      return "자소서에 적으신 실패나 좌절 경험에서, 본인이 스스로에게 던진 질문은 무엇이었습니까?";
    },
  },
  {
    difficulty: "core",
    build: (a, level) => {
      if (!a.themes.includes("career") && a.majorHints.length === 0)
        return null;
      return level === "high"
        ? "자소서에 적은 진로 희망과 관련해, 지금까지 본인이 직접 해 온 구체적 노력을 말하시오."
        : "자기소개서에 쓴 진로 계획이 있다면, 대학 입학 후 그것을 어떻게 실현할 것입니까?";
    },
  },
  {
    difficulty: "core",
    build: (_a, level) =>
      level === "high"
        ? "자기소개서에 쓴 활동 중, 본인에게 가장 큰 배움을 준 경험은 무엇이며 그 이유는?"
        : "자기소개서에 기재한 활동 중 본인의 전공 적합성을 가장 잘 보여주는 것을 고르고, 그 이유를 설명하시오.",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "지금까지 답변은 전부 준비한 것처럼 들렸습니다. 준비하지 않은 질문을 드리죠. 오늘 본인이 느낀 가장 강한 감정은 무엇이었으며, 왜 그랬습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "5초 안에 답하십시오. 본인의 가장 큰 단점 하나를 말하고, 그것이 학교생활(학업)에 어떤 영향을 줄 수 있는지 설명하시오.",
  },
  {
    difficulty: "pressure",
    build: (a, _level) => {
      if (a.sentences.length === 0) return null;
      const longest =
        a.sentences.slice().sort((x, y) => y.length - x.length)[0] ?? "";
      return `자소서에 "${longest.length > 40 ? longest.slice(0, 40) + "…" : longest}"라고 적으셨는데, 만약 면접관이 그 문장에 사실이 아닌 부분이 있다고 의심한다면 본인은 어떻게 입증하겠습니까?`;
    },
  },
  {
    difficulty: "pressure",
    build: (_a, level) =>
      level === "high"
        ? "같은 반 친구가 본인의 자기소개서 내용과 정반대로 행동한다고 가정해 봅시다. 본인은 그 친구에게 어떻게 대하겠습니까?"
        : "동기가 본인보다 성적이 좋고 활동도 뛰어나다고 가정합시다. 본인은 그 동기와 어떻게 차별화되는 본인만의 강점이 있습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "오늘 면접에서 본인이 가장 답변하기 어려웠던 질문은 무엇이며, 왜 그렇습니까?",
  },
  {
    difficulty: "pressure",
    build: (_a, _level) =>
      "5초 안에 답하십시오. 본인을 한 단어로 표현하고, 그 이유를 설명하시오.",
  },
];
function generateResumeQuestions(level, resume, count = 7) {
  const analysis = analyzeText(resume);
  const out = [];
  const seenText = /* @__PURE__ */ new Set();
  let id = 0;
  for (const tpl of TEMPLATES) {
    if (out.length >= count) break;
    const text = tpl.build(analysis, level);
    if (!text) continue;
    const key = text.slice(0, 30);
    if (seenText.has(key)) continue;
    seenText.add(key);
    out.push({
      id: `q-${id++}`,
      difficulty: tpl.difficulty,
      text,
    });
  }
  if (out.filter((q) => q.difficulty === "pressure").length < 2)
    for (const t of [
      "본인이 리더가 되어야 할 상황에서, 팀원 대부분이 본인의 의견에 반대한다면 어떻게 하겠습니까?",
      "면접관이 본인의 자소서 내용 중 한 문장을 의심하고 있다고 느낀다면, 본인은 어떻게 대처하겠습니까?",
      "본인이 대학(학교)에 입학하면 가장 먼저 하고 싶은 일은 무엇입니까? 단, 전공 수업은 제외합니다.",
    ]) {
      if (out.length >= count) break;
      const key = t.slice(0, 30);
      if (seenText.has(key)) continue;
      seenText.add(key);
      out.push({
        id: `q-${id++}`,
        difficulty: "pressure",
        text: t,
      });
    }
  return out.slice(0, count);
}
var ABSTRACT_CLICHES = [
  "열심히",
  "최선을",
  "노력했",
  "소통",
  "협동",
  "다양한",
  "성장했",
  "많이 배웠",
  "무조건",
  "항상",
  "완벽",
  "열정",
];
var CONCRETE_EVIDENCE = [
  "%",
  "명",
  "번",
  "시간",
  "주",
  "개월",
  "결과",
  "직접",
  "만들",
  "해결",
  "측정",
];
function evaluateLocalInterrupt(args) {
  const clean = args.partialAnswer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  if (charCount < 50)
    return {
      shouldInterrupt: false,
      cutLine: "",
      followUpQuestion: "",
    };
  const hasCliche = ABSTRACT_CLICHES.some((w) => clean.includes(w));
  const hasConcrete = CONCRETE_EVIDENCE.some((w) => clean.includes(w));
  if (
    (args.difficulty === "core" || args.difficulty === "pressure") &&
    hasCliche &&
    !hasConcrete &&
    charCount >= 55
  )
    return {
      shouldInterrupt: true,
      cutLine: `잠깐만요. 방금 "${ABSTRACT_CLICHES.find((w) => clean.includes(w)) ?? "열심히"}"라는 표현을 쓰셨는데, 거기까지만 들을게요.`,
      followUpQuestion: `추상적인 말 말고, 본인이 빠졌을 때 그 활동 결과가 어떻게 달라졌을지 수치나 구체적 행동 하나로만 말해보세요.`,
    };
  if (charCount >= 115 && args.difficulty !== "followup")
    return {
      shouldInterrupt: true,
      cutLine: "잠깐만요, 답변이 길어지고 있어서 핵심만 먼저 듣겠습니다.",
      followUpQuestion:
        "서론 빼고, 그래서 본인이 내린 결정과 그 결과의 한계점이 정확히 무엇이었습니까?",
    };
  return {
    shouldInterrupt: false,
    cutLine: "",
    followUpQuestion: "",
  };
}
function generateFollowUp$1(args) {
  const { question, answer, resume, level } = args;
  const clean = answer.replace(/\s+/g, " ").trim();
  const charCount = clean.replace(/\s/g, "").length;
  const analysis = analyzeText(resume);
  const score = scoreAnswer(answer, question, analysis);
  if (charCount < 10) return null;
  if (args.turnIndex >= 9) return null;
  const isPressure = args.difficulty === "pressure";
  const answerStems = new Set(tokenize(clean));
  const questionStems = new Set(tokenize(question));
  let qOverlap = 0;
  questionStems.forEach((s) => {
    if (answerStems.has(s)) qOverlap += 1;
  });
  if (questionStems.size >= 3 && qOverlap === 0 && charCount >= 20)
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "off_topic",
      text: "방금 말씀하신 내용은 제 질문의 핵심과 어긋나 있습니다. 준비하신 답변을 외워 말하지 마시고, 제가 물은 요지에 대해서만 딱 한 가지 근거로 다시 답해 보세요.",
    };
  const clicheHits = ABSTRACT_CLICHES.filter((w) => clean.includes(w)).length;
  const hasConcrete = CONCRETE_EVIDENCE.some((w) => clean.includes(w));
  const hasSpecific = [
    "예를",
    "예를들면",
    "예를 들면",
    "구체적",
    "사례",
    "그때",
    "당시",
    "상황",
  ].some((m) => clean.includes(m));
  if (
    (clicheHits >= 1 && !hasConcrete && !hasSpecific) ||
    (!hasSpecific && !hasConcrete && charCount >= 25 && !isPressure)
  )
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "abstract",
      text:
        level === "high"
          ? '방금 말씀이 너무 추상적입니다. "열심히 했다" 말고, 그때 본인이 직접 한 행동과 숫자로 확인할 수 있는 변화 하나만 대답해 보세요.'
          : "누구나 할 수 있는 추상적인 답변처럼 들립니다. 본인이 그 역할을 맡지 않았어도 똑같은 결과가 나왔을까요? 반박해 보십시오.",
    };
  if (analysis.keywords.length > 0 && !isPressure) {
    const touched = analysis.keywords.find((k) => answerStems.has(k.word));
    if (touched)
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: "deepen",
        text: `방금 "${touched.word}" 이야기를 하셨는데, 만약 그때 반대 입장에 있던 사람의 시선에서 본인을 평가한다면 어떤 비판을 받을까요?`,
      };
  }
  if (score.total >= 70 && charCount > 80 && !isPressure)
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "deepen",
      text:
        level === "high"
          ? "논리는 알겠습니다. 그런데 그 과정에서 본인이 실패하거나 포기하고 싶었던 결정적 순간에는 왜 끝까지 다른 선택을 했는지 납득시켜 보세요."
          : "잘 정리하셨지만 한 가지만 짚죠. 그 경험이 실제로 대학 전공 수업에서 마주칠 실패를 버티는 데 무슨 근거가 됩니까?",
    };
  if (score.total < 55 && charCount > 15)
    return {
      id: `fu-${Date.now()}`,
      difficulty: "followup",
      reason: "abstract",
      text: "핵심이 흐립니다. 지금 한 말을 딱 한 문장으로 줄인다면 결론이 무엇이며, 그 결론을 뒷받침할 사실 하나는 무엇입니까?",
    };
  return null;
}
function generateLocalFeedback(args) {
  const { level, resume, turns } = args;
  const analysis = analyzeText(resume);
  const items = turns.map((t) => {
    if (t.skipped || t.answer.replace(/\s/g, "").length < 5)
      return {
        question: t.question,
        difficulty: t.difficulty,
        answer: t.answer,
        skipped: true,
        scores: {
          content: 10,
          clarity: 15,
          attitude: 20,
          total: 15,
        },
        comment:
          '답변이 비어 있습니다. 실전 면접에서는 침묵보다 짧더라도 말을 시작하는 것이 낫습니다. "잘 모르겠지만 제 생각에는…"처럼 시작해 보세요.',
        keywords: ["침묵", "준비 부족"],
      };
    const score = scoreAnswer(t.answer, t.question, analysis);
    const comment = buildItemComment(t, score, level);
    const keywords = dedupeKeywords([
      ...score.keywords,
      ...(score.issues.length ? ["보완 필요"] : []),
    ]);
    return {
      question: t.question,
      difficulty: t.difficulty,
      answer: t.answer,
      skipped: false,
      scores: {
        content: score.content,
        clarity: score.clarity,
        attitude: score.attitude,
        total: score.total,
      },
      comment,
      keywords,
    };
  });
  const answered = items.filter((i) => !i.skipped);
  const overall =
    items.length === 0
      ? 0
      : Math.round(
          items.reduce((s, i) => s + i.scores.total, 0) / items.length,
        );
  return {
    overall,
    strengths: aggregateStrengths(answered, analysis),
    improvements: aggregateImprovements(answered, analysis),
    advice: buildAdvice(
      overall,
      level,
      analysis,
      answered.length,
      turns.length,
    ),
    items,
  };
}
function buildItemComment(t, score, level) {
  const parts = [];
  if (score.total >= 80)
    parts.push("질문의 의도를 잘 파악하고 구체적으로 답변했습니다.");
  else if (score.total >= 65)
    parts.push("전반적으로 무난한 답변이나, 한두 군데 보완하면 더 좋아집니다.");
  else if (score.total >= 45)
    parts.push("기본 방향은 있으나 설득력이 부족합니다.");
  else parts.push("답변이 짧거나 핵심이 흐립니다.");
  const actionable = score.issues.slice(0, 2);
  for (const iss of actionable) parts.push(iss);
  if (level === "univ" && t.difficulty === "pressure")
    parts.push("압박 질문에서도 차분한 어조를 유지하는 연습이 필요합니다.");
  return parts.join(" ");
}
function aggregateStrengths(answered, analysis) {
  const out = [];
  if (answered.length === 0) return out;
  if (answered.reduce((s, i) => s + i.scores.total, 0) / answered.length >= 70)
    out.push("전반적으로 답변이 구체적이고 차분했습니다.");
  if (answered.filter((i) => i.scores.clarity >= 70).length >= 2)
    out.push("답변 구성이 비교적 정돈되어 있었습니다.");
  if (answered.filter((i) => i.scores.attitude >= 70).length >= 2)
    out.push("활동에서의 배움·느낌을 표현하는 태도가 좋았습니다.");
  if (
    analysis.themes.includes("leadership") ||
    analysis.themes.includes("activity")
  )
    out.push(
      "자소서의 활동·리더십 경험을 답변에 연결하려는 노력이 보였습니다.",
    );
  if (out.length === 0)
    out.push("면접 분위기를 피하지 않고 끝까지 답변을 시도했습니다.");
  return out.slice(0, 4);
}
function aggregateImprovements(answered, analysis) {
  const out = [];
  if (answered.length === 0) {
    out.push(
      "다음 연습에서는 질문이 끝나자마자 먼저 한두 문장이라도 말을 시작해 보세요.",
    );
    return out;
  }
  if (answered.filter((i) => i.scores.content < 55).length >= 2)
    out.push("질문의 핵심 단어를 답변 첫 문장에 담는 연습을 해 보세요.");
  if (answered.filter((i) => i.scores.clarity < 55).length >= 2)
    out.push("답변을 먼저 핵심 → 예시 → 배움 구조로 나누어 말해 보세요.");
  if (
    answered.filter((i) => i.answer.replace(/\s/g, "").length < 60).length >= 2
  )
    out.push("구체적 사례(상황·행동·결과)를 한 가지라도 더 덧붙여 보세요.");
  if (analysis.themes.length === 0)
    out.push(
      "자소서에 구체적 활동·경험 단어가 부족합니다. 생기부를 더 풍부히 적어두면 질문도 유리해집니다.",
    );
  if (out.length === 0)
    out.push(
      "압박 질문에서 잠깐 멈칫하는 경향이 있으니, 5초 침묵 후에도 말을 이어가는 연습이 필요합니다.",
    );
  return out.slice(0, 4);
}
function buildAdvice(overall, level, analysis, answeredCount, totalCount) {
  const lvl = level === "high" ? "고등학교" : "대학교";
  return `${
    analysis.themes.length > 0
      ? `자소서에서 ${analysis.themes
          .slice(0, 3)
          .map((t) => THEME_LABELS[t])
          .join("·")} 관련 내용이 두드러졌습니다. `
      : ""
  }${answeredCount < totalCount ? `총 ${totalCount}문항 중 ${answeredCount}문항만 답변했으니, 다음엔 침묵을 두려워하지 말고 말을 시작하는 것이 가장 큰 과제입니다. ` : ""}${overall >= 80 ? "실전에 가까운 답변력입니다. 시간 압박 상황에서도 이 흐름을 유지해 보세요." : overall >= 60 ? `${lvl} 면접 기본은 갖췄습니다. 구체적 사례와 배움을 한 줄 더 덧붙이면 훨씬 설득력이 올라갑니다.` : overall >= 40 ? `${lvl} 면접 대비 연습이 더 필요합니다. 질문별로 핵심→예시→배움 구조를 미리 정리해 두세요.` : `실전 대비가 시급합니다. ${lvl} 면접은 자소서 경험을 한두 줄이라도 말로 꺼내는 것이 핵심입니다.`}`;
}
function dedupeKeywords(kws) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const k of kws) {
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out.slice(0, 6);
}
//#endregion
//#region src/lib/passgate/ai.ts
async function generateQuestions(level, resume, count = 7) {
  try {
    const r = await aiQuestions({
      data: {
        level,
        resume: resume.slice(0, 8e3),
        count,
      },
    });
    if (r.questions.length > 0)
      return {
        questions: r.questions,
        source: "ai",
      };
  } catch {}
  return {
    questions: generateResumeQuestions(level, resume, count),
    source: "local",
  };
}
async function evaluateMidAnswerInterrupt(args) {
  try {
    const r = await aiInterruptCheck({
      data: {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        partialAnswer: args.partialAnswer.slice(0, 2e3),
        resume: args.resume.slice(0, 8e3),
      },
    });
    if (r.error !== "unavailable")
      return {
        shouldInterrupt: r.shouldInterrupt,
        cutLine: r.cutLine,
        followUpQuestion: r.followUpQuestion,
      };
  } catch {}
  return evaluateLocalInterrupt({
    question: args.question,
    partialAnswer: args.partialAnswer,
    difficulty: args.difficulty,
    level: args.level,
  });
}
async function generateFollowUp(args) {
  try {
    const r = await aiFollowUp({
      data: {
        level: args.level,
        question: args.question.slice(0, 400),
        difficulty: args.difficulty,
        answer: args.answer.slice(0, 4e3),
        resume: args.resume.slice(0, 8e3),
      },
    });
    if (r.error !== "unavailable") {
      if (!r.shouldFollowUp || !r.text) return null;
      return {
        id: `fu-${Date.now()}`,
        difficulty: "followup",
        reason: r.reason || "followup",
        text: r.text,
      };
    }
  } catch {}
  return generateFollowUp$1(args);
}
async function generateFeedback(level, resume, turns, useAi = true) {
  const local = generateLocalFeedback({
    level,
    resume,
    turns,
  });
  if (!useAi)
    return {
      feedback: local,
      source: "local",
    };
  try {
    const r = await aiFeedback({
      data: {
        level,
        turns,
      },
    });
    if (r.feedback)
      return {
        feedback: JSON.parse(r.feedback),
        source: "ai",
      };
  } catch {}
  return {
    feedback: local,
    source: "local",
  };
}
//#endregion
//#region src/components/passgate/InterviewScreen.tsx
var MAX_INTERRUPTS = 2;
var INTERRUPT_COOLDOWN_QUESTIONS = 2;
var MAX_FOLLOW_UPS = 3;
function InterviewScreen({
  level,
  resume,
  useMic,
  questions: initialQuestions,
  isGuest,
  onFinish,
  onExit,
}) {
  const [questions, setQuestions] = (0, import_react.useState)(
    initialQuestions,
  );
  const questionsRef = (0, import_react.useRef)(initialQuestions);
  const [idx, setIdx] = (0, import_react.useState)(0);
  const [phase, setPhase] = (0, import_react.useState)("asking");
  const [turns, setTurns] = (0, import_react.useState)([]);
  const [transcript, setTranscript] = (0, import_react.useState)("");
  const [interim, setInterim] = (0, import_react.useState)("");
  const thinkSeconds = useMic ? 5 : 8;
  const [countdown, setCountdown] = (0, import_react.useState)(thinkSeconds);
  const [muted, setMuted] = (0, import_react.useState)(false);
  const [listening, setListening] = (0, import_react.useState)(false);
  const [aiSpeaking, setAiSpeaking] = (0, import_react.useState)(false);
  const [babbling, setBabbling] = (0, import_react.useState)(false);
  const [error, setError] = (0, import_react.useState)(null);
  const [followUpCount, setFollowUpCount] = (0, import_react.useState)(0);
  const [interruptsUsed, setInterruptsUsed] = (0, import_react.useState)(0);
  const [interruptCooldown, setInterruptCooldown] = (0, import_react.useState)(
    0,
  );
  const [interruptBanner, setInterruptBanner] = (0, import_react.useState)(
    null,
  );
  const [typingPulseKey, setTypingPulseKey] = (0, import_react.useState)(0);
  const [idleSeconds, setIdleSeconds] = (0, import_react.useState)(0);
  const q = questions[idx];
  const transcriptRef = (0, import_react.useRef)("");
  const phaseRef = (0, import_react.useRef)("asking");
  const idxRef = (0, import_react.useRef)(0);
  const turnsRef = (0, import_react.useRef)([]);
  const mutedRef = (0, import_react.useRef)(false);
  const resumeRef = (0, import_react.useRef)(resume);
  const levelRef = (0, import_react.useRef)(level);
  const isGuestRef = (0, import_react.useRef)(isGuest);
  const followUpCountRef = (0, import_react.useRef)(0);
  const interruptsUsedRef = (0, import_react.useRef)(0);
  const interruptCooldownRef = (0, import_react.useRef)(0);
  const interruptCheckInFlightRef = (0, import_react.useRef)(false);
  const lastInterruptCheckLenRef = (0, import_react.useRef)(0);
  const checksThisTurnRef = (0, import_react.useRef)(0);
  const recognitionRef = (0, import_react.useRef)(null);
  const speakHandleRef = (0, import_react.useRef)(null);
  const countdownTimerRef = (0, import_react.useRef)(null);
  const babbleTimerRef = (0, import_react.useRef)(null);
  const interruptDebounceRef = (0, import_react.useRef)(null);
  const lastSpeechAtRef = (0, import_react.useRef)(0);
  const skipUsedRef = (0, import_react.useRef)(false);
  (0, import_react.useEffect)(() => {
    phaseRef.current = phase;
  }, [phase]);
  (0, import_react.useEffect)(() => {
    idxRef.current = idx;
  }, [idx]);
  (0, import_react.useEffect)(() => {
    turnsRef.current = turns;
  }, [turns]);
  (0, import_react.useEffect)(() => {
    mutedRef.current = muted;
  }, [muted]);
  (0, import_react.useEffect)(() => {
    transcriptRef.current = transcript;
  }, [transcript]);
  (0, import_react.useEffect)(() => {
    questionsRef.current = questions;
  }, [questions]);
  (0, import_react.useEffect)(() => {
    followUpCountRef.current = followUpCount;
  }, [followUpCount]);
  (0, import_react.useEffect)(() => {
    warmVoices();
    return () => {
      setSfxMuted(false);
    };
  }, []);
  const clearInterruptDebounce = (0, import_react.useCallback)(() => {
    if (interruptDebounceRef.current) {
      window.clearTimeout(interruptDebounceRef.current);
      interruptDebounceRef.current = null;
    }
  }, []);
  const clearBabbleTimer = (0, import_react.useCallback)(() => {
    if (babbleTimerRef.current) {
      window.clearInterval(babbleTimerRef.current);
      babbleTimerRef.current = null;
    }
  }, []);
  const stopListening = (0, import_react.useCallback)(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);
  const interruptAI = (0, import_react.useCallback)(() => {
    if (speakHandleRef.current) {
      speakHandleRef.current.cancel();
      speakHandleRef.current = null;
    }
    stopSpeaking();
    setAiSpeaking(false);
  }, []);
  const commitTurn = (0, import_react.useCallback)(
    (skipped, interrupted, interruptedByAi = false) => {
      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;
      const t = {
        questionId: cur.id,
        question: cur.text,
        difficulty: cur.difficulty,
        transcript: transcriptRef.current.trim(),
        status: skipped ? "skipped" : "reviewing",
        skipped,
        interrupted,
        interruptedByAi,
        startedAt: Date.now(),
        endedAt: Date.now(),
      };
      setTurns((prev) => [...prev, t]);
      turnsRef.current = [...turnsRef.current, t];
    },
    [],
  );
  const finishInterview = (0, import_react.useCallback)(async () => {
    setPhase("loading");
    phaseRef.current = "loading";
    stopListening();
    clearBabbleTimer();
    clearInterruptDebounce();
    interruptAI();
    const finalTurns = turnsRef.current;
    const payload = finalTurns.map((t) => ({
      question: t.question,
      difficulty: t.difficulty,
      answer: t.transcript,
      skipped: t.skipped,
    }));
    try {
      const { feedback, source } = await generateFeedback(
        levelRef.current,
        resumeRef.current,
        payload,
        !isGuestRef.current,
      );
      onFinish(finalTurns, feedback, source);
    } catch {
      onFinish(
        finalTurns,
        {
          overall: 0,
          strengths: [],
          improvements: [],
          advice: "피드백 생성 중 오류가 발생했습니다.",
          items: [],
        },
        "local",
      );
    }
  }, [
    stopListening,
    clearBabbleTimer,
    clearInterruptDebounce,
    interruptAI,
    onFinish,
  ]);
  const beginQuestion = (0, import_react.useCallback)((qIndex) => {
    const question = questionsRef.current[qIndex];
    if (!question) return;
    if (qIndex > 0 && interruptCooldownRef.current > 0) {
      interruptCooldownRef.current = Math.max(
        0,
        interruptCooldownRef.current - 1,
      );
      setInterruptCooldown(interruptCooldownRef.current);
    }
    setError(null);
    setInterruptBanner(null);
    setTranscript("");
    setInterim("");
    setIdleSeconds(0);
    transcriptRef.current = "";
    skipUsedRef.current = false;
    lastInterruptCheckLenRef.current = 0;
    checksThisTurnRef.current = 0;
    interruptCheckInFlightRef.current = false;
    setPhase("asking");
    phaseRef.current = "asking";
    setAiSpeaking(true);
    const nextQ = questionsRef.current[qIndex + 1];
    if (nextQ && !mutedRef.current) preloadVoice(nextQ.text);
    if (mutedRef.current || !ttsSupported()) {
      setAiSpeaking(false);
      window.setTimeout(() => beginThinking(qIndex, false), 800);
      return;
    }
    const intro =
      qIndex === 0
        ? `네, 반갑습니다. 긴장 너무 하지 마시고요, 편하게 이야기한다고 생각하세요. 그럼 시작해 볼게요. ${question.text}`
        : question.difficulty === "followup" && question.reason !== "interrupt"
          ? `음, 방금 말씀하신 거요. ${question.text}`
          : question.text;
    speakHandleRef.current = speak(intro, {
      onStart: () => setAiSpeaking(true),
      onEnd: () => {
        setAiSpeaking(false);
        if (phaseRef.current === "asking") beginThinking(qIndex, false);
      },
      onError: () => {
        setAiSpeaking(false);
        if (phaseRef.current === "asking") beginThinking(qIndex, false);
      },
    });
  }, []);
  const goNext = (0, import_react.useCallback)(() => {
    setTranscript("");
    setInterim("");
    transcriptRef.current = "";
    clearBabbleTimer();
    clearInterruptDebounce();
    stopListening();
    const next = idxRef.current + 1;
    if (next >= questionsRef.current.length) {
      finishInterview();
      return;
    }
    playNext();
    setIdx(next);
    idxRef.current = next;
    window.setTimeout(() => beginQuestion(next), 550);
  }, [
    clearBabbleTimer,
    clearInterruptDebounce,
    stopListening,
    beginQuestion,
    finishInterview,
  ]);
  const triggerAiMidAnswerInterrupt = (0, import_react.useCallback)(
    (cutLine, followUpQuestion) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;
      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      setBabbling(false);
      playInterruptAlert();
      interruptsUsedRef.current += 1;
      setInterruptsUsed(interruptsUsedRef.current);
      interruptCooldownRef.current = 3;
      setInterruptCooldown(INTERRUPT_COOLDOWN_QUESTIONS);
      setInterruptBanner(cutLine);
      setPhase("asking");
      phaseRef.current = "asking";
      commitTurn(false, true, true);
      const fu = {
        id: `int-${Date.now()}`,
        difficulty: "followup",
        reason: "interrupt",
        text: followUpQuestion,
      };
      const curIdx = idxRef.current;
      const newQueue = [...questionsRef.current];
      newQueue.splice(curIdx + 1, 0, fu);
      questionsRef.current = newQueue;
      setQuestions(newQueue);
      const spokenCut = cutLine || "잠깐만요, 거기까지 듣겠습니다.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(spokenCut, {
          onEnd: () => {
            setAiSpeaking(false);
            goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            goNext();
          },
        });
      } else window.setTimeout(() => goNext(), 1200);
    },
    [
      clearBabbleTimer,
      clearInterruptDebounce,
      stopListening,
      commitTurn,
      goNext,
    ],
  );
  const runInterruptEvaluation = (0, import_react.useCallback)(
    async (textSnapshot) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;
      if (interruptCheckInFlightRef.current) return;
      const cur = questionsRef.current[idxRef.current];
      if (!cur) return;
      const compactLen = textSnapshot.replace(/\s/g, "").length;
      if (compactLen < 45 || compactLen - lastInterruptCheckLenRef.current < 28)
        return;
      if (checksThisTurnRef.current >= 2) return;
      lastInterruptCheckLenRef.current = compactLen;
      checksThisTurnRef.current += 1;
      interruptCheckInFlightRef.current = true;
      try {
        const res = await evaluateMidAnswerInterrupt({
          level: levelRef.current,
          question: cur.text,
          difficulty: cur.difficulty,
          partialAnswer: textSnapshot,
          resume: resumeRef.current,
        });
        if (
          res.shouldInterrupt &&
          res.followUpQuestion &&
          phaseRef.current === "answering" &&
          interruptsUsedRef.current < MAX_INTERRUPTS &&
          interruptCooldownRef.current === 0
        )
          triggerAiMidAnswerInterrupt(res.cutLine, res.followUpQuestion);
      } finally {
        interruptCheckInFlightRef.current = false;
      }
    },
    [triggerAiMidAnswerInterrupt],
  );
  const scheduleInterruptCheck = (0, import_react.useCallback)(
    (latestText) => {
      if (phaseRef.current !== "answering") return;
      if (
        interruptsUsedRef.current >= MAX_INTERRUPTS ||
        interruptCooldownRef.current > 0
      )
        return;
      const compactLen = latestText.replace(/\s/g, "").length;
      if (compactLen < 45) return;
      if (
        compactLen >= 95 &&
        compactLen - lastInterruptCheckLenRef.current >= 30
      ) {
        clearInterruptDebounce();
        runInterruptEvaluation(latestText);
        return;
      }
      clearInterruptDebounce();
      interruptDebounceRef.current = window.setTimeout(() => {
        if (phaseRef.current === "answering")
          runInterruptEvaluation(transcriptRef.current);
      }, 1700);
    },
    [clearInterruptDebounce, runInterruptEvaluation],
  );
  const beginThinking = (0, import_react.useCallback)(
    (qIndex, interrupted) => {
      const totalThink = useMic ? 5 : 8;
      setPhase("thinking");
      phaseRef.current = "thinking";
      setCountdown(totalThink);
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      let n = totalThink;
      countdownTimerRef.current = window.setInterval(() => {
        n -= 1;
        setCountdown(n);
        if (n > 0) playCountdownBeep(n <= 2);
        if (n <= 0) {
          if (countdownTimerRef.current)
            window.clearInterval(countdownTimerRef.current);
          beginAnswering(qIndex, interrupted);
        }
      }, 1e3);
    },
    [useMic],
  );
  const startListening = (0, import_react.useCallback)(() => {
    if (recognitionRef.current)
      try {
        recognitionRef.current.abort();
      } catch {}
    setListening(true);
    const rec = startRecognition({
      onResult: (text, isFinal) => {
        lastSpeechAtRef.current = Date.now();
        setIdleSeconds(0);
        setBabbling(false);
        if (isFinal) {
          const nextText = transcriptRef.current
            ? transcriptRef.current + " " + text
            : text;
          transcriptRef.current = nextText;
          setTranscript(nextText);
          setInterim("");
          scheduleInterruptCheck(nextText);
        } else setInterim(text);
      },
      onError: (err) => {
        if (err === "not-supported") return;
        if (err === "no-speech") return;
        if (err === "not-allowed" || err === "service-not-allowed") {
          setError(
            "마이크 권한이 거부되었습니다. 키보드로 답변할 수 있습니다.",
          );
          setListening(false);
        }
      },
      onEnd: () => {
        setListening(false);
        if (phaseRef.current === "answering" && useMic && !mutedRef.current)
          window.setTimeout(() => {
            if (phaseRef.current === "answering") startListening();
          }, 250);
      },
    });
    recognitionRef.current = rec;
  }, [useMic, scheduleInterruptCheck]);
  const SILENCE_MS = useMic ? 12e3 : 28e3;
  const aiCutIn = (0, import_react.useCallback)(
    (reason) => {
      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      setBabbling(false);
      const cutLine =
        reason === "silence"
          ? "네, 괜찮아요. 그럼 다음 질문으로 넘어가 볼게요."
          : reason === "babble"
            ? "잠깐만요. 말이 좀 길어지는 것 같은데, 핵심만 한두 문장으로 다시 말해볼래요?"
            : "네, 알겠습니다. 거기까지 듣죠. 다음 질문 할게요.";
      if (!mutedRef.current && ttsSupported()) {
        setAiSpeaking(true);
        speakHandleRef.current = speak(cutLine, {
          onEnd: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            goNext();
          },
          onError: () => {
            setAiSpeaking(false);
            commitTurn(true, reason === "user");
            goNext();
          },
        });
      } else {
        commitTurn(true, reason === "user");
        goNext();
      }
    },
    [
      clearBabbleTimer,
      clearInterruptDebounce,
      stopListening,
      commitTurn,
      goNext,
    ],
  );
  const startBabbleWatch = (0, import_react.useCallback)(() => {
    clearBabbleTimer();
    babbleTimerRef.current = window.setInterval(() => {
      if (phaseRef.current !== "answering") {
        clearBabbleTimer();
        return;
      }
      const since = Date.now() - lastSpeechAtRef.current;
      setIdleSeconds(Math.floor(since / 1e3));
      if (since > SILENCE_MS) aiCutIn("silence");
      else if (
        transcriptRef.current.length > 0 &&
        since > (useMic ? 4e3 : 12e3) &&
        document.activeElement?.tagName !== "TEXTAREA"
      )
        setBabbling(true);
    }, 1e3);
  }, [clearBabbleTimer, SILENCE_MS, useMic, aiCutIn]);
  const beginAnswering = (0, import_react.useCallback)(
    (_qIndex, _interrupted) => {
      setPhase("answering");
      phaseRef.current = "answering";
      lastSpeechAtRef.current = Date.now();
      setIdleSeconds(0);
      startBabbleWatch();
      if (useMic && sttSupported()) startListening();
    },
    [useMic, startBabbleWatch, startListening],
  );
  const handleSubmitAnswer = (0, import_react.useCallback)(async () => {
    if (phaseRef.current !== "answering") return;
    const text = transcriptRef.current.trim();
    if (!text) {
      playClick();
      aiCutIn("silence");
      return;
    }
    playConfirm();
    clearBabbleTimer();
    clearInterruptDebounce();
    stopListening();
    commitTurn(false, false);
    const curIdx = idxRef.current;
    const cur = questionsRef.current[curIdx];
    const compactLen = text.replace(/\s/g, "").length;
    if (cur && followUpCountRef.current < MAX_FOLLOW_UPS && compactLen >= 10) {
      setPhase("reviewing");
      phaseRef.current = "reviewing";
      try {
        const fu = await generateFollowUp({
          question: cur.text,
          answer: text,
          resume: resumeRef.current,
          level: levelRef.current,
          difficulty: cur.difficulty,
          turnIndex: turnsRef.current.length,
        });
        if (fu) {
          const newQueue = [...questionsRef.current];
          newQueue.splice(curIdx + 1, 0, fu);
          questionsRef.current = newQueue;
          setQuestions(newQueue);
          setFollowUpCount((c) => c + 1);
          followUpCountRef.current += 1;
        }
      } catch {}
    }
    goNext();
  }, [
    clearBabbleTimer,
    clearInterruptDebounce,
    stopListening,
    commitTurn,
    goNext,
    aiCutIn,
  ]);
  const handleSkip = (0, import_react.useCallback)(() => {
    if (skipUsedRef.current) return;
    playClick();
    skipUsedRef.current = true;
    if (phaseRef.current === "asking") interruptAI();
    aiCutIn("user");
  }, [interruptAI, aiCutIn]);
  const handleInterrupt = (0, import_react.useCallback)(() => {
    if (phaseRef.current !== "asking") return;
    playClick();
    interruptAI();
    beginThinking(idxRef.current, true);
  }, [interruptAI, beginThinking]);
  const toggleMute = (0, import_react.useCallback)(() => {
    setMuted((m) => {
      const next = !m;
      setSfxMuted(next);
      if (next) interruptAI();
      else playClick();
      return next;
    });
  }, [interruptAI]);
  (0, import_react.useEffect)(() => {
    if (questionsRef.current.length > 0) beginQuestion(0);
    return () => {
      if (countdownTimerRef.current)
        window.clearInterval(countdownTimerRef.current);
      clearBabbleTimer();
      clearInterruptDebounce();
      stopListening();
      stopSpeaking();
    };
  }, []);
  const progressPct = questions.length
    ? ((idx + 1) / questions.length) * 100
    : 0;
  const difficultyLabel = {
    warmup: "준비",
    core: "핵심",
    pressure: "압박",
    followup: "꼬리",
  };
  const difficultyColor = {
    warmup: "border-[#34d399] text-[#34d399]",
    core: "border-[#60a5fa] text-[#60a5fa]",
    pressure: "border-[#ff4757] text-[#ff4757]",
    followup: "border-[#c084fc] text-[#c084fc]",
  };
  const urgency = Math.max(0, thinkSeconds - countdown);
  const timerBorder = `rgb(${Math.min(255, 200 + urgency * 8)}, ${Math.max(40, 120 - urgency * 12)}, ${Math.max(40, 80 - urgency * 6)})`;
  const timerGlow =
    urgency >= 2
      ? `0 0 ${4 + urgency * 4}px rgba(255, 71, 87, ${0.3 + urgency * 0.1})`
      : "none";
  const timerScale = 1 + urgency * 0.04;
  const silenceLimitSec = Math.round(SILENCE_MS / 1e3);
  const remainingGraceSec = Math.max(0, silenceLimitSec - idleSeconds);
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "min-h-screen flex flex-col",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
        className:
          "border-b-2 border-[#333] bg-[#1a1a2e]/95 backdrop-blur sticky top-0 z-10",
        children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
          className: "max-w-5xl mx-auto px-6 py-4",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className: "flex items-center justify-between gap-4 flex-wrap",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  className: "flex items-center gap-3 flex-wrap",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                      onClick: () => {
                        playClick();
                        onExit();
                      },
                      className:
                        "font-kr text-sm text-[#909090] hover:text-[#e0e0e0]",
                      children: "◀ 종료",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-[#444]",
                      children: "|",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                      className: "font-pixel text-xs text-[#ffd700]",
                      children: [idx + 1, "/", questions.length],
                    }),
                    followUpCount > 0 &&
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                        className:
                          "text-xs text-[#c084fc] flex items-center gap-1 ml-1 font-kr",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                            MessageCircleMore,
                            { className: "w-3.5 h-3.5" },
                          ),
                          "꼬리 ",
                          followUpCount,
                        ],
                      }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                      className: `pixel-tag flex items-center gap-1 ${interruptCooldown > 0 ? "border-[#707070] text-[#909090]" : interruptsUsed >= MAX_INTERRUPTS ? "border-[#555] text-[#666]" : "border-[#ff8a93] text-[#ff8a93]"}`,
                      title: "면접당 최대 2회, 사용 후 2문항 동안 비활성화",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, {
                          className: "w-3 h-3",
                        }),
                        interruptCooldown > 0
                          ? `개입 제한 (${interruptCooldown}문항)`
                          : `개입 ${interruptsUsed}/${MAX_INTERRUPTS}`,
                      ],
                    }),
                    isGuest &&
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                        className:
                          "pixel-tag border-[#707070] text-[#909090] flex items-center gap-1",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lock, {
                            className: "w-3 h-3",
                          }),
                          " GUEST",
                        ],
                      }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                  onClick: toggleMute,
                  className: "pixel-btn p-2",
                  title: muted ? "음성 및 효과음 켜기" : "음성 및 효과음 끄기",
                  children: muted
                    ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(VolumeX, {
                        className: "w-4 h-4",
                      })
                    : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Volume2, {
                        className: "w-4 h-4 text-[#ffd700]",
                      }),
                }),
              ],
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
              className:
                "mt-3 h-3 bg-[#0d1b3e] border-2 border-[#333] overflow-hidden",
              children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
                className: "h-full bg-[#ffd700] transition-all duration-500",
                style: { width: `${progressPct}%` },
              }),
            }),
          ],
        }),
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
        className: "flex-1 max-w-5xl w-full mx-auto px-6 py-8 space-y-6",
        children: [
          interruptBanner &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 border-[#ff4757] bg-[#ff4757]/15 px-5 py-4 flex items-center gap-3 animate-interrupt-shake",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Zap, {
                  className: "w-5 h-5 text-[#ff4757] shrink-0",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-pixel text-[11px] text-[#ff4757]",
                      children: "INTERVIEWER INTERRUPT!",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                      className: "font-kr text-sm text-[#ffd6da] mt-1",
                      children: ["“", interruptBanner, "”"],
                    }),
                  ],
                }),
              ],
            }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "flex items-center gap-3 flex-wrap",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                className: `pixel-tag ${difficultyColor[q?.difficulty ?? "core"]}`,
                children: difficultyLabel[q?.difficulty ?? "core"],
              }),
              q?.reason === "off_topic" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                  className: "text-xs text-[#ff8a93] font-kr",
                  children: "· 동문서답 추궁",
                }),
              q?.reason === "abstract" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                  className: "text-xs text-[#ffd700] font-kr",
                  children: "· 구체성 검증",
                }),
              q?.reason === "interrupt" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                  className: "text-xs text-[#ff4757] font-kr",
                  children: "· 중간 개입 질문",
                }),
              phase === "asking" &&
                aiSpeaking &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                  className:
                    "text-xs text-[#a0a0a0] flex items-center gap-1.5 font-kr",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "w-2 h-2 bg-[#ffd700] animate-pixel-blink",
                    }),
                    "질문 읽는 중",
                  ],
                }),
              phase === "thinking" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                  className:
                    "text-xs text-[#ff4757] flex items-center gap-1.5 font-kr",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Timer, {
                      className: "w-3.5 h-3.5",
                    }),
                    "THINK…",
                  ],
                }),
              phase === "answering" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                  className:
                    "text-xs text-[#34d399] flex items-center gap-1.5 font-kr",
                  children: [
                    useMic
                      ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mic, {
                          className: "w-3.5 h-3.5",
                        })
                      : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Keyboard, {
                          className: "w-3.5 h-3.5",
                        }),
                    useMic ? "ANSWER" : "TYPING MODE",
                  ],
                }),
              phase === "reviewing" &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
                  className:
                    "text-xs text-[#c084fc] flex items-center gap-1.5 font-kr",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
                      className: "w-3.5 h-3.5 animate-spin",
                    }),
                    "답변 검토 중…",
                  ],
                }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "pixel-box p-6 md:p-8",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                className: "font-pixel text-[10px] text-[#707070] mb-3",
                children: "INTERVIEWER",
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                "p",
                {
                  className:
                    "font-kr text-xl md:text-2xl font-bold leading-snug animate-fade-in-up",
                  children: q?.text,
                },
                q?.id,
              ),
              phase === "asking" &&
                aiSpeaking &&
                !interruptBanner &&
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                  onClick: handleInterrupt,
                  className:
                    "pixel-btn mt-6 inline-flex items-center gap-2 px-4 py-2 text-xs",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Hand, {
                      className: "w-4 h-4 text-[#ffd700]",
                    }),
                    "끊고 답하기",
                  ],
                }),
            ],
          }),
          phase === "thinking" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 bg-[#16213e] p-5 flex items-center gap-5 transition-all duration-1000",
              style: {
                borderColor: timerBorder,
                boxShadow: timerGlow,
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  className:
                    "relative w-16 h-16 shrink-0 transition-transform duration-1000",
                  style: { transform: `scale(${timerScale})` },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
                      className: "w-16 h-16 -rotate-90",
                      viewBox: "0 0 36 36",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
                          cx: "18",
                          cy: "18",
                          r: "15.5",
                          fill: "none",
                          stroke: "#0d1b3e",
                          strokeWidth: "3",
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
                          cx: "18",
                          cy: "18",
                          r: "15.5",
                          fill: "none",
                          stroke: timerBorder,
                          strokeWidth: "3",
                          strokeDasharray: `${(countdown / thinkSeconds) * 97.4} 97.4`,
                          strokeLinecap: "round",
                          className: "transition-all duration-1000 ease-linear",
                        }),
                      ],
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className:
                        "absolute inset-0 flex items-center justify-center text-2xl font-pixel font-bold transition-colors duration-1000",
                      style: { color: timerBorder },
                      children: countdown,
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                      className: "font-kr font-bold text-[#ff8a93]",
                      children: [
                        thinkSeconds,
                        "초간 생각할 시간",
                        !useMic ? " (타자 모드 여유 시간)" : ".",
                      ],
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-kr text-sm text-[#ff8a93]/70 mt-0.5",
                      children: "끝나면 바로 답변 시작. 면접관이 기다린다.",
                    }),
                  ],
                }),
              ],
            }),
          phase === "reviewing" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "pixel-box p-6 flex items-center gap-4 animate-fade-in-up",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
                  className: "w-6 h-6 animate-spin text-[#c084fc]",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-kr text-sm font-bold text-[#e0e0e0]",
                      children: "면접관이 방금 답변을 검토하고 있습니다…",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "font-kr text-xs text-[#909090] mt-0.5",
                      children:
                        "내용이 추상적이거나 질문과 다르면 바로 꼬리질문이 들어옵니다.",
                    }),
                  ],
                }),
              ],
            }),
          phase === "answering" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className: "space-y-4 animate-fade-in-up",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  className: "pixel-box p-5",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                      className:
                        "flex items-center justify-between mb-3 gap-2 flex-wrap",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                          className: "flex items-center gap-2",
                          children: [
                            useMic
                              ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                  Mic,
                                  {
                                    className: `w-4 h-4 ${listening ? "text-[#ffd700]" : "text-[#707070]"}`,
                                  },
                                )
                              : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                  MicOff,
                                  { className: "w-4 h-4 text-[#ffd700]" },
                                ),
                            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                              "span",
                              {
                                className: "font-kr text-sm font-medium",
                                children: useMic
                                  ? "음성 답변"
                                  : "키보드 타이핑 답변 (여유 시간)",
                              },
                            ),
                            useMic &&
                              listening &&
                              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                "span",
                                {
                                  className: "relative flex h-2 w-2 ml-1",
                                  children: [
                                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                      "span",
                                      {
                                        className:
                                          "animate-pulse-ring absolute inline-flex h-full w-full bg-[#ffd700]",
                                      },
                                    ),
                                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                      "span",
                                      {
                                        className:
                                          "relative inline-flex h-2 w-2 bg-[#ffd700]",
                                      },
                                    ),
                                  ],
                                },
                              ),
                            !useMic &&
                              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                "span",
                                {
                                  className:
                                    "text-[11px] font-pixel text-[#34d399] ml-1",
                                  children: [
                                    "KEY FX ON · ",
                                    transcript.length,
                                    "자",
                                  ],
                                },
                              ),
                          ],
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                          className: "flex items-center gap-3",
                          children: [
                            !useMic &&
                              idleSeconds >= 6 &&
                              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                "span",
                                {
                                  className:
                                    "text-xs font-kr text-[#ffd700]/80",
                                  children: [
                                    "입력 유예 ",
                                    remainingGraceSec,
                                    "초",
                                  ],
                                },
                              ),
                            babbling &&
                              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                "span",
                                {
                                  className:
                                    "text-xs text-[#ffd700] flex items-center gap-1 font-kr",
                                  children: [
                                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                      TriangleAlert,
                                      { className: "w-3.5 h-3.5" },
                                    ),
                                    "정리해서 말해보세요",
                                  ],
                                },
                              ),
                          ],
                        }),
                      ],
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                      "div",
                      {
                        className: `min-h-[120px] border-2 border-[#333] bg-[#0d1b3e] p-4 font-kr text-[#e0e0e0] leading-relaxed ${typingPulseKey > 0 ? "animate-key-flash" : ""}`,
                        children:
                          transcript || interim
                            ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                "p",
                                {
                                  className: "whitespace-pre-wrap",
                                  children: [
                                    transcript,
                                    interim &&
                                      /* @__PURE__ */ (0,
                                      import_jsx_runtime.jsxs)("span", {
                                        className: "text-[#909090]",
                                        children: [
                                          transcript ? " " : "",
                                          interim,
                                        ],
                                      }),
                                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                      "span",
                                      {
                                        className:
                                          "animate-blink text-[#ffd700]",
                                        children: "▌",
                                      },
                                    ),
                                  ],
                                },
                              )
                            : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                                className: "text-[#606060]",
                                children: useMic
                                  ? listening
                                    ? "말씀하세요… 인식된 텍스트가 여기 표시됩니다."
                                    : "마이크를 준비하고 있습니다…"
                                  : "아래 입력칸에 답변을 타자로 작성하세요. (입력 시 타건음 & 이펙트 작동)",
                              }),
                      },
                      typingPulseKey > 0
                        ? `pulse-${typingPulseKey % 2}`
                        : "idle",
                    ),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
                      value: transcript,
                      onChange: (e) => {
                        const val = e.target.value;
                        setTranscript(val);
                        transcriptRef.current = val;
                        lastSpeechAtRef.current = Date.now();
                        setIdleSeconds(0);
                        setBabbling(false);
                        if (!useMic) {
                          playTick();
                          setTypingPulseKey((k) => k + 1);
                        }
                        scheduleInterruptCheck(val);
                      },
                      placeholder: useMic
                        ? "마이크가 없거나 인식이 어려우면 여기에 직접 적어주세요."
                        : "여기에 답변을 입력하세요… (28초간 입력이 없으면 자동으로 다음 질문으로 넘어갑니다)",
                      rows: 3,
                      className:
                        "pixel-input mt-3 w-full p-3 font-kr text-sm resize-y scrollbar-thin",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                      className: "mt-4 flex flex-wrap items-center gap-3",
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                          onClick: () => void handleSubmitAnswer(),
                          className: "pixel-btn-primary px-5 py-2.5 text-xs",
                          children: "답변 완료",
                        }),
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                          onClick: handleSkip,
                          className:
                            "pixel-btn px-4 py-2.5 text-xs flex items-center gap-2",
                          children: [
                            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                              SkipForward,
                              { className: "w-4 h-4" },
                            ),
                            "넘어가기",
                          ],
                        }),
                        useMic &&
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                            "button",
                            {
                              onClick: () => {
                                playClick();
                                if (listening) stopListening();
                                else startListening();
                              },
                              className:
                                "pixel-btn px-4 py-2.5 text-xs flex items-center gap-2",
                              children: listening
                                ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                    import_jsx_runtime.Fragment,
                                    {
                                      children: [
                                        /* @__PURE__ */ (0,
                                        import_jsx_runtime.jsx)(Square, {
                                          className: "w-4 h-4 text-[#ff4757]",
                                        }),
                                        "마이크 중지",
                                      ],
                                    },
                                  )
                                : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                                    import_jsx_runtime.Fragment,
                                    {
                                      children: [
                                        /* @__PURE__ */ (0,
                                        import_jsx_runtime.jsx)(Mic, {
                                          className: "w-4 h-4 text-[#ffd700]",
                                        }),
                                        "마이크 다시",
                                      ],
                                    },
                                  ),
                            },
                          ),
                      ],
                    }),
                  ],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                  className: "text-xs text-[#707070] px-1 font-kr",
                  children: [
                    useMic
                      ? "12초 이상 침묵이면 면접관이 끊고 다음 질문으로 넘어갑니다."
                      : "타자 모드에서는 28초간 여유가 주어집니다.",
                    " ",
                    "결정적인 순간에는 면접관이 말을 끊고 파고들 수 있으며(최대 2회, 사용 후 2문항 쿨다운), 추상적이거나 동문서답이면 꼬리질문이 이어집니다.",
                  ],
                }),
              ],
            }),
          error &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className:
                "border-2 border-[#ffd700] bg-[#ffd700]/10 text-[#ffd700] px-4 py-3 text-sm flex items-center gap-2 font-kr",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TriangleAlert, {
                  className: "w-4 h-4 shrink-0",
                }),
                error,
              ],
            }),
          phase === "loading" &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className: "pixel-box p-10 flex flex-col items-center gap-3",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
                  className: "w-8 h-8 animate-pixel-blink text-[#ffd700]",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                  className: "font-pixel text-sm text-[#ffd700]",
                  children: "INTERVIEW END",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                  className: "font-kr text-sm text-[#a0a0a0]",
                  children: "피드백 분석 중…",
                }),
              ],
            }),
          turns.length > 0 &&
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", {
              className: "pixel-box",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("summary", {
                  onClick: () => playClick(),
                  className:
                    "cursor-pointer px-5 py-3 text-sm text-[#a0a0a0] select-none font-kr",
                  children: ["답변 기록 (", turns.length, ")"],
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
                  className: "px-5 pb-5 space-y-3",
                  children: turns.map((t, i) =>
                    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                      "div",
                      {
                        className: "border-l-2 border-[#444] pl-3 py-1",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                            className: "text-xs text-[#707070] mb-0.5 font-kr",
                            children: [
                              "Q",
                              i + 1,
                              ". ",
                              difficultyLabel[t.difficulty] ?? t.difficulty,
                              t.skipped &&
                                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                  "span",
                                  {
                                    className: "text-[#ff4757] ml-2",
                                    children: "· 넘어감",
                                  },
                                ),
                              t.interruptedByAi &&
                                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                  "span",
                                  {
                                    className: "text-[#ff8a93] ml-2",
                                    children: "· 면접관 개입",
                                  },
                                ),
                              t.interrupted &&
                                !t.interruptedByAi &&
                                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                  "span",
                                  {
                                    className: "text-[#ffd700] ml-2",
                                    children: "· 중단됨",
                                  },
                                ),
                            ],
                          }),
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                            className: "font-kr text-sm text-[#c0c0c0]",
                            children: t.question,
                          }),
                          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                            className: "font-kr text-sm text-[#909090] mt-1",
                            children: ["→ ", t.transcript || "(답변 없음)"],
                          }),
                        ],
                      },
                      i,
                    ),
                  ),
                }),
              ],
            }),
        ],
      }),
    ],
  });
}
//#endregion
//#region src/components/passgate/FeedbackScreen.tsx
function FeedbackScreen({ feedback, source, onRestart, onHome }) {
  const { overall, strengths, improvements, advice, items } = feedback;
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "min-h-screen flex flex-col",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("header", {
        className: "border-b border-stone-800/60 bg-stone-950/90 backdrop-blur",
        children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
          className: "max-w-5xl mx-auto px-6 py-5 flex items-center gap-3",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
              className:
                "w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center",
              children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Award, {
                className: "w-5 h-5 text-amber-400",
              }),
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
                  className: "text-lg font-bold",
                  children: "면접 결과",
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                  className: "text-xs text-stone-400 -mt-0.5",
                  children: "AI 면접관의 피드백",
                }),
              ],
            }),
          ],
        }),
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
        className: "flex-1 max-w-5xl w-full mx-auto px-6 py-10 space-y-8",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
            className:
              "rounded-3xl border border-stone-800 bg-gradient-to-br from-stone-900/80 to-stone-950 p-8",
            children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
              className: "flex flex-col md:flex-row items-center gap-8",
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScoreRing, {
                  score: overall,
                }),
                /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                  className: "flex-1 text-center md:text-left",
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "text-sm text-stone-400 mb-1",
                      children: "종합 평가",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
                      className: "text-2xl font-serif-kr font-bold mb-3",
                      children:
                        overall >= 80
                          ? "우수한 면접 태도입니다"
                          : overall >= 60
                            ? "무난한 흐름, 보완이 필요합니다"
                            : overall >= 40
                              ? "기본은 갖췄으나 연습이 더 필요합니다"
                              : "실전 대비가 시급합니다",
                    }),
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "text-stone-400 leading-relaxed",
                      children: advice,
                    }),
                    source === "local" &&
                      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                        className:
                          "text-xs text-amber-400/70 mt-2 flex items-center gap-1 justify-center md:justify-start",
                        children: [
                          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                            TriangleAlert,
                            { className: "w-3.5 h-3.5" },
                          ),
                          "AI 서버가 연결되지 않아 기본 평가로 표시됩니다.",
                        ],
                      }),
                  ],
                }),
              ],
            }),
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "grid grid-cols-1 md:grid-cols-2 gap-5",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, {
                title: "잘한 점",
                icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CircleCheck, {
                  className: "w-4 h-4 text-emerald-400",
                }),
                accent: "emerald",
                children: strengths.length
                  ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
                      className: "space-y-2 text-sm text-stone-300",
                      children: strengths.map((s, i) =>
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                          "li",
                          {
                            className: "flex gap-2",
                            children: [
                              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                "span",
                                {
                                  className: "text-emerald-400 mt-0.5",
                                  children: "•",
                                },
                              ),
                              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                "span",
                                { children: s },
                              ),
                            ],
                          },
                          i,
                        ),
                      ),
                    })
                  : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "text-sm text-stone-500",
                      children:
                        "분석된 장점이 없습니다. 답변을 더 많이 시도해 보세요.",
                    }),
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, {
                title: "보완할 점",
                icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendingUp, {
                  className: "w-4 h-4 text-sky-400",
                }),
                accent: "sky",
                children: improvements.length
                  ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
                      className: "space-y-2 text-sm text-stone-300",
                      children: improvements.map((s, i) =>
                        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
                          "li",
                          {
                            className: "flex gap-2",
                            children: [
                              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                "span",
                                {
                                  className: "text-sky-400 mt-0.5",
                                  children: "•",
                                },
                              ),
                              /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                                "span",
                                { children: s },
                              ),
                            ],
                          },
                          i,
                        ),
                      ),
                    })
                  : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                      className: "text-sm text-stone-500",
                      children: "특별한 보완점이 감지되지 않았습니다.",
                    }),
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
            className: "space-y-4",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
                className: "flex items-center gap-2",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lightbulb, {
                    className: "w-4 h-4 text-amber-400",
                  }),
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
                    className: "text-lg font-bold",
                    children: "질문별 피드백",
                  }),
                ],
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
                className: "space-y-4",
                children: items.map((it, i) =>
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
                    ItemCard,
                    {
                      n: i + 1,
                      item: it,
                    },
                    i,
                  ),
                ),
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "flex flex-col sm:flex-row gap-3 pb-12 pt-2",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
                onClick: () => {
                  playConfirm();
                  onRestart();
                },
                className:
                  "px-6 py-3 rounded-xl bg-amber-500 text-stone-950 font-bold hover:bg-amber-400 transition-colors flex items-center justify-center gap-2",
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RotateCcw, {
                    className: "w-4 h-4",
                  }),
                  "다시 연습하기",
                ],
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
                onClick: () => {
                  playClick();
                  onHome();
                },
                className:
                  "px-6 py-3 rounded-xl bg-stone-800 hover:bg-stone-700 font-medium transition-colors",
                children: "처음으로",
              }),
            ],
          }),
        ],
      }),
    ],
  });
}
function ScoreRing({ score }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;
  const color = score >= 70 ? "#34d399" : score >= 50 ? "#fbbf24" : "#fb7185";
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "relative w-36 h-36 shrink-0",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
        className: "w-36 h-36 -rotate-90",
        viewBox: "0 0 120 120",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
            cx: "60",
            cy: "60",
            r,
            fill: "none",
            stroke: "rgb(28 25 23)",
            strokeWidth: "10",
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
            cx: "60",
            cy: "60",
            r,
            fill: "none",
            stroke: color,
            strokeWidth: "10",
            strokeDasharray: c,
            strokeDashoffset: offset,
            strokeLinecap: "round",
            className: "transition-all duration-1000",
          }),
        ],
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
        className: "absolute inset-0 flex flex-col items-center justify-center",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
            className: "text-4xl font-bold",
            style: { color },
            children: score,
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
            className: "text-xs text-stone-500",
            children: "/ 100",
          }),
        ],
      }),
    ],
  });
}
function Card({ title, icon, accent, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: `rounded-2xl border ${accent === "emerald" ? "border-emerald-500/20" : "border-sky-500/20"} bg-stone-900/40 p-5`,
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
        className: "flex items-center gap-2 mb-3",
        children: [
          icon,
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h4", {
            className: "font-bold",
            children: title,
          }),
        ],
      }),
      children,
    ],
  });
}
function ItemCard({ n, item }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className: "rounded-2xl border border-stone-800 bg-stone-900/40 p-5",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
        className: "flex items-start justify-between gap-3",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "flex-1",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
                className: "text-xs text-stone-500 mb-1",
                children: [
                  "Q",
                  n,
                  " · ",
                  {
                    warmup: "준비",
                    core: "핵심",
                    pressure: "압박",
                  }[item.difficulty],
                  item.skipped &&
                    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                      className: "text-rose-400 ml-2",
                      children: "· 넘어감",
                    }),
                ],
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
                className: "font-medium text-stone-200",
                children: item.question,
              }),
            ],
          }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
            className: "text-right shrink-0",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                className: `text-2xl font-bold ${item.scores.total >= 70 ? "text-emerald-400" : item.scores.total >= 50 ? "text-amber-400" : "text-rose-400"}`,
                children: item.scores.total,
              }),
              /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
                className: "text-xs text-stone-500",
                children: "/100",
              }),
            ],
          }),
        ],
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
        className:
          "mt-3 rounded-xl bg-stone-950/60 border border-stone-800 p-3 text-sm text-stone-300 leading-relaxed",
        children: item.answer
          ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
              className: "line-clamp-3",
              children: ["“", item.answer, "”"],
            })
          : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
              className: "text-stone-500",
              children: "(답변 없음)",
            }),
      }),
      !item.skipped &&
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
          className: "mt-3 grid grid-cols-3 gap-2",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MiniScore, {
              label: "내용",
              v: item.scores.content,
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MiniScore, {
              label: "구성",
              v: item.scores.clarity,
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MiniScore, {
              label: "태도",
              v: item.scores.attitude,
            }),
          ],
        }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
        className: "mt-3 text-sm text-stone-300 leading-relaxed",
        children: item.comment,
      }),
      item.keywords.length > 0 &&
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
          className: "mt-3 flex flex-wrap gap-1.5",
          children: item.keywords.map((k, i) =>
            /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
              "span",
              {
                className:
                  "text-xs px-2 py-0.5 rounded-full bg-stone-800 border border-stone-700 text-stone-400",
                children: ["#", k],
              },
              i,
            ),
          ),
        }),
    ],
  });
}
function MiniScore({ label, v }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
    className:
      "rounded-lg bg-stone-950/60 border border-stone-800 px-2 py-1.5 text-center",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
        className: "text-[10px] text-stone-500",
        children: label,
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
        className: "text-sm font-bold text-stone-200",
        children: v,
      }),
    ],
  });
}
//#endregion
//#region src/routes/index.tsx?tsr-split=component
function Index() {
  const [authState, setAuthState] = (0, import_react.useState)("checking");
  const [user, setUser] = (0, import_react.useState)(null);
  const [phase, setPhase] = (0, import_react.useState)("setup");
  const [level, setLevel] = (0, import_react.useState)("univ");
  const [activeResume, setActiveResume] = (0, import_react.useState)("");
  const [useMic, setUseMic] = (0, import_react.useState)(true);
  const [questions, setQuestions] = (0, import_react.useState)([]);
  const [runKey, setRunKey] = (0, import_react.useState)(0);
  const [feedback, setFeedback] = (0, import_react.useState)(null);
  const [feedbackSource, setFeedbackSource] = (0, import_react.useState)(
    "local",
  );
  (0, import_react.useEffect)(() => {
    const stored = getStoredSession();
    if (stored) {
      setUser(stored);
      setAuthState(stored.isGuest ? "guest" : "authed");
    } else setAuthState("unauthed");
  }, []);
  const handleAuth = (0, import_react.useCallback)((authedUser) => {
    setUser(authedUser);
    setAuthState("authed");
  }, []);
  const handleGuest = (0, import_react.useCallback)(() => {
    setUser(signInGuest());
    setAuthState("guest");
  }, []);
  const handleSignOut = (0, import_react.useCallback)(() => {
    signOutLocal();
    setUser(null);
    setActiveResume("");
    setAuthState("unauthed");
    setPhase("setup");
  }, []);
  const startInterview = (0, import_react.useCallback)(
    async (lvl, resume, mic) => {
      setLevel(lvl);
      setUseMic(mic);
      setActiveResume(resume);
      setPhase("loading-questions");
      const { questions: qs } = await generateQuestions(lvl, resume, 7);
      setQuestions(qs);
      setRunKey((k) => k + 1);
      setPhase("interview");
    },
    [],
  );
  const finishInterview = (0, import_react.useCallback)((_t, fb, src) => {
    setActiveResume("");
    setFeedback(fb);
    setFeedbackSource(src);
    setPhase("feedback");
  }, []);
  const restart = (0, import_react.useCallback)(() => {
    setFeedback(null);
    setRunKey((k) => k + 1);
    setPhase("interview");
  }, []);
  const goHome = (0, import_react.useCallback)(() => {
    setActiveResume("");
    setPhase("setup");
    setQuestions([]);
    setFeedback(null);
  }, []);
  if (authState === "checking")
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
      className: "min-h-screen flex flex-col items-center justify-center gap-3",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
          className: "w-7 h-7 animate-pixel-blink text-[#ffd700]",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
          className: "font-kr text-sm text-[#a0a0a0]",
          children: "로딩 중…",
        }),
      ],
    });
  if (authState === "unauthed")
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoginScreen, {
      onAuth: handleAuth,
      onGuest: handleGuest,
    });
  if (phase === "loading-questions")
    return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
      className: "min-h-screen flex flex-col items-center justify-center gap-4",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoaderCircle, {
          className: "w-8 h-8 animate-pixel-blink text-[#ffd700]",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
          className: "font-pixel text-sm text-[#ffd700]",
          children: "LOADING…",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
          className: "font-kr text-sm text-[#a0a0a0]",
          children: "면접관이 자소서를 읽고 있어요…",
        }),
      ],
    });
  const isGuest = user?.isGuest ?? false;
  if (phase === "interview")
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
      InterviewScreen,
      {
        level,
        resume: activeResume,
        useMic,
        questions,
        isGuest,
        onFinish: finishInterview,
        onExit: goHome,
      },
      runKey,
    );
  if (phase === "feedback" && feedback)
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FeedbackScreen, {
      feedback,
      source: feedbackSource,
      onRestart: restart,
      onHome: goHome,
    });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SetupScreen, {
    isGuest,
    userEmail: user?.username ?? null,
    onStart: startInterview,
    onSignOut: handleSignOut,
  });
}
//#endregion
export { Index as component };
