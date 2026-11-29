import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { type ReactNode } from "react";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1a2e] px-4 text-[#e0e0e0]">
      <div className="max-w-md text-center pixel-box p-8">
        <h1 className="font-pixel text-4xl text-[#ffd700]">404</h1>
        <h2 className="mt-4 text-xl font-bold">페이지를 찾을 수 없습니다</h2>
        <p className="mt-2 text-sm text-[#a0a0a0]">
          요청하신 페이지가 존재하지 않거나 이동되었습니다.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="pixel-btn-primary inline-flex items-center justify-center px-5 py-2.5 text-sm"
          >
            홈으로 돌아가기
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1a1a2e] px-4 text-[#e0e0e0]">
      <div className="max-w-md text-center pixel-box p-8">
        <h1 className="text-xl font-bold text-[#ffd700]">
          페이지를 불러오지 못했습니다
        </h1>
        <p className="mt-2 text-sm text-[#a0a0a0]">
          일시적인 오류가 발생했습니다. 다시 시도하거나 처음으로 돌아가 주세요.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="pixel-btn-primary inline-flex items-center justify-center px-4 py-2 text-sm"
          >
            다시 시도
          </button>
          <a
            href="/"
            className="pixel-btn inline-flex items-center justify-center px-4 py-2 text-sm"
          >
            처음으로
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()(
  {
    head: () => ({
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { title: "passgate · 입시 면접 연습" },
        {
          name: "description",
          content: "자기소개서 기반 AI 면접관과 고입·대입 면접을 연습하세요.",
        },
        { property: "og:title", content: "passgate · 입시 면접 연습" },
        {
          property: "og:description",
          content: "자기소개서 기반 AI 면접관과 고입·대입 면접을 연습하세요.",
        },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [
        {
          rel: "stylesheet",
          href: appCss,
        },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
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
  },
);

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}
