import {
  _ as createFileRoute,
  b as useRouter,
  d as Scripts,
  f as HeadContent,
  g as lazyRouteComponent,
  h as Outlet,
  m as createRouter,
  v as createRootRouteWithContext,
  y as Link,
} from "../_libs/@tanstack/react-router+[...].mjs";
import {
  n as require_jsx_runtime,
  t as QueryClientProvider,
} from "../_libs/react+tanstack__react-query.mjs";
import { t as QueryClient } from "../_libs/tanstack__query-core.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/router-DjAgv_u5.js
var import_jsx_runtime = require_jsx_runtime();
var styles_default = "/assets/styles-BBs36AOy.css";
function NotFoundComponent() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
    className:
      "flex min-h-screen items-center justify-center bg-[#1a1a2e] px-4 text-[#e0e0e0]",
    children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
      className: "max-w-md text-center pixel-box p-8",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
          className: "font-pixel text-4xl text-[#ffd700]",
          children: "404",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
          className: "mt-4 text-xl font-bold",
          children: "페이지를 찾을 수 없습니다",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
          className: "mt-2 text-sm text-[#a0a0a0]",
          children: "요청하신 페이지가 존재하지 않거나 이동되었습니다.",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
          className: "mt-6",
          children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
            to: "/",
            className:
              "pixel-btn-primary inline-flex items-center justify-center px-5 py-2.5 text-sm",
            children: "홈으로 돌아가기",
          }),
        }),
      ],
    }),
  });
}
function ErrorComponent({ error, reset }) {
  console.error(error);
  const router = useRouter();
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
    className:
      "flex min-h-screen items-center justify-center bg-[#1a1a2e] px-4 text-[#e0e0e0]",
    children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
      className: "max-w-md text-center pixel-box p-8",
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
          className: "text-xl font-bold text-[#ffd700]",
          children: "페이지를 불러오지 못했습니다",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
          className: "mt-2 text-sm text-[#a0a0a0]",
          children:
            "일시적인 오류가 발생했습니다. 다시 시도하거나 처음으로 돌아가 주세요.",
        }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
          className: "mt-6 flex flex-wrap justify-center gap-2",
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
              onClick: () => {
                router.invalidate();
                reset();
              },
              className:
                "pixel-btn-primary inline-flex items-center justify-center px-4 py-2 text-sm",
              children: "다시 시도",
            }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
              href: "/",
              className:
                "pixel-btn inline-flex items-center justify-center px-4 py-2 text-sm",
              children: "처음으로",
            }),
          ],
        }),
      ],
    }),
  });
}
var Route$1 = createRootRouteWithContext()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      { title: "passgate · 입시 면접 연습" },
      {
        name: "description",
        content: "자기소개서 기반 AI 면접관과 고입·대입 면접을 연습하세요.",
      },
      {
        property: "og:title",
        content: "passgate · 입시 면접 연습",
      },
      {
        property: "og:description",
        content: "자기소개서 기반 AI 면접관과 고입·대입 면접을 연습하세요.",
      },
      {
        property: "og:type",
        content: "website",
      },
      {
        name: "twitter:card",
        content: "summary_large_image",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: styles_default,
      },
      {
        rel: "preconnect",
        href: "https://fonts.googleapis.com",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Noto+Sans+KR:wght@400;500;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://cdn.jsdelivr.net/gh/neodgm/neodgm@5.1.0/webfonts/style.css",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
function RootShell({ children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("html", {
    lang: "ko",
    children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("head", {
        children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HeadContent, {}),
      }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("body", {
        children: [
          children,
          /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Scripts, {}),
        ],
      }),
    ],
  });
}
function RootComponent() {
  const { queryClient } = Route$1.useRouteContext();
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QueryClientProvider, {
    client: queryClient,
    children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {}),
  });
}
var $$splitComponentImporter = () => import("./routes-DWrFj6lF.mjs");
var rootRouteChildren = {
  IndexRoute: createFileRoute("/")({
    ssr: false,
    head: () => ({
      meta: [
        { title: "passgate · 입시 면접 연습" },
        {
          name: "description",
          content:
            "자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.",
        },
        {
          property: "og:title",
          content: "passgate · 입시 면접 연습",
        },
        {
          property: "og:description",
          content:
            "자기소개서 기반 맞춤 질문으로 고입·대입 면접을 실전처럼 연습하세요.",
        },
        {
          property: "og:type",
          content: "website",
        },
        {
          name: "twitter:card",
          content: "summary_large_image",
        },
      ],
    }),
    component: lazyRouteComponent($$splitComponentImporter, "component"),
  }).update({
    id: "/",
    path: "/",
    getParentRoute: () => Route$1,
  }),
};
var routeTree = Route$1._addFileChildren(rootRouteChildren)._addFileTypes();
var getRouter = () => {
  const queryClient = new QueryClient();
  return createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });
};
//#endregion
export { getRouter };
