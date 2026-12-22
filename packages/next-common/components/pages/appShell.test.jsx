// @vitest-environment jsdom
import React from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { expect, it, onTestFinished, vi } from "vitest";
import { usePageProperties, usePageProps } from "next-common/context/page";
import { withCommonProps } from "next-common/lib";
import App from "./appShell";
import { backendApi } from "next-common/services/nextApi";

vi.mock("next-common/utils/constants", () =>
  import("next-common/lib/commonProps/testCookies"),
);
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => true,
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: async () => ({ result: { name: "viewer" } }) },
  backendApi: { fetch: vi.fn(async () => ({ result: { value: 123 } })) },
}));
vi.mock("next-common/context/global", () => import("next-common/context/page"));
vi.mock("next-common/store", () => ({ store: {} }));
vi.mock("react-redux", () => ({ Provider: ({ children }) => children }));
vi.mock("next/head", () => ({ default: () => null }));
vi.mock("next-common/components/systemVersionUpgrade", () => ({
  default: () => null,
}));
vi.mock("next-common/components/errorBoundary", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/charts/canvasContextFallback", () => ({}));
vi.mock(
  "next-common/components/myDeposits/context/accountDepositsContext",
  () => ({
    default: ({ children }) => children,
  }),
);

async function load(id, props) {
  const result = await withCommonProps(async () => ({ props }))({
    req: { headers: { "user-agent": "test", cookie: "auth-token=test-only" } },
    resolvedUrl: `/referenda/${id}?page=2`,
    query: { id },
  });
  return result.props;
}

it("serializes page data once and preserves route metadata and ID fallback", async () => {
  const detail = { title: "unique page title" };
  const json = JSON.stringify(await load("0", { detail }));
  expect(json.match(/unique page title/g)).toHaveLength(1);
  expect(JSON.parse(json).pageProperties).toEqual({
    props: { id: "0", detail },
    id: "0",
    isList: true,
    listPageType: "referenda",
    isDetail: true,
    type: "referenda",
    referenceTime: expect.any(Number),
    userAgent: "test",
    scanHeight: 123,
    relayScanHeight: 123,
  });
});

function Page({ detail, id, user, chain }) {
  const page = usePageProperties();
  const props = usePageProps();
  expect(props).toBe(page.props);
  expect(detail).toBe(props.detail);
  expect(user).toBeUndefined();
  expect(chain).toBe(process.env.CHAIN);
  return (
    <span>{[id, props.id, detail.title, props.user?.name].join("/")}</span>
  );
}

function clientApp(pageProps) {
  return (
    <App Component={Page} pageProps={JSON.parse(JSON.stringify(pageProps))} />
  );
}

it("restores component props on SSR, hydration and navigation with distinct page and route IDs", async () => {
  let root;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  onTestFinished(() => {
    act(() => root?.unmount());
    vi.unstubAllGlobals();
  });
  const first = await load("0", { detail: { title: "first" } });
  const container = document.createElement("div");
  container.innerHTML = renderToString(
    <App Component={Page} pageProps={first} />,
  );
  expect(container.textContent).toBe("0/0/first/");

  const onRecoverableError = vi.fn();
  await act(async () => {
    root = hydrateRoot(container, clientApp(first), { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();

  const next = await load("1", {
    id: "normalized",
    user: { name: "profile" },
    detail: { title: "second" },
  });
  expect(next.user.name).toBe("viewer");
  act(() => root.render(clientApp(next)));
  expect(container.textContent).toBe("1/normalized/second/profile");
});

it("passes through props for pages without withCommonProps", () => {
  const PlainPage = ({ message }) => <span>{message}</span>;
  const app = <App Component={PlainPage} pageProps={{ message: "hello" }} />;
  expect(renderToString(app)).toContain("hello");
});

it.each([false, true])(
  "keeps an outage snapshot for a Next data request (%s) and sends 503 for HTML",
  async (dataRequest) => {
    const res = { statusCode: 200, setHeader: vi.fn() };
    const headers = {
      "user-agent": "test",
      ...(dataRequest && { "x-nextjs-data": "1" }),
    };
    const page = Promise.withResolvers();
    backendApi.fetch.mockClear();
    const pending = withCommonProps(() => page.promise)({
      res,
      req: { headers },
      resolvedUrl: "/referenda/0",
      query: { id: "0" },
    });
    expect(backendApi.fetch).toHaveBeenCalledWith("inspect/relay-scan-height");
    page.resolve({ props: { detail: null, detailUnavailable: true } });
    const { props } = await pending;
    expect(res.statusCode).toBe(dataRequest ? 200 : 503);
    expect(res.setHeader).toHaveBeenCalledWith(
      "Cache-Control",
      "private, no-store",
    );
    expect(props.pageProperties.props).toEqual({
      id: "0",
      detail: null,
      detailUnavailable: true,
    });
  },
);
