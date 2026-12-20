import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";
import { isNumericId } from "next-common/utils/routeParams";
import { withCommonProps } from "./index";

vi.mock("next-common/services/nextApi", () => {
  const api = { fetch: vi.fn() };
  return { default: api, backendApi: api };
});
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(),
}));
vi.mock("next-common/utils/constants", () => ({
  CACHE_KEY: {
    connectedAccount: "connected-account",
    themeMode: "theme-mode",
    navCollapsed: "nav-collapsed",
    navSubmenuVisible: "nav-submenu-visible",
  },
}));

function request(overrides = {}) {
  return {
    resolvedUrl: "/referenda/0?page=2",
    query: { id: "0", page: "2" },
    params: { id: "0" },
    req: { headers: { "user-agent": "test" } },
    res: { statusCode: 200, setHeader: vi.fn() },
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  backendApi.fetch.mockResolvedValue({});
});

it.each(["bad/id", "summary"])("rejects %s before any request", async (id) => {
  const page = vi.fn();
  const load = withCommonProps(page, { validateParams: { id: isNumericId } });
  expect(await load(request({ params: { id } }))).toEqual({ notFound: true });
  expect(page).not.toHaveBeenCalled();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("rejects malformed segments even without a page-specific validator", async () => {
  expect(
    await withCommonProps()(request({ params: { slug: ["ok", ".."] } })),
  ).toEqual({ notFound: true });
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("redirects old Safari before fetching any data", async () => {
  const req = { headers: { "user-agent": "Version/13.1 Safari" } };
  expect((await withCommonProps()(request({ req }))).redirect.destination).toBe(
    "/incompatible",
  );
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("starts all public and viewer reads alongside the page and keeps route and page props distinct", async () => {
  const page = Promise.withResolvers();
  const cookie =
    "theme-mode=dark; nav-collapsed=false; nav-submenu-visible={}; connected-account=%7B%22address%22%3A%22alice%22%7D";
  const req = { headers: { cookie, "user-agent": "browser" } };
  const responses = {
    "user/profile": { name: "viewer" },
    "user/status": { enabled: true },
    admins: ["admin"],
    "inspect/scan-height": { value: 0 },
    "inspect/relay-scan-height": { value: 42 },
  };
  isAssetHubMigrated.mockReturnValue(true);
  backendApi.fetch.mockImplementation(async (path) => ({
    result: responses[path],
  }));
  const result = withCommonProps(() => page.promise)(request({ req }));
  expect(backendApi.fetch.mock.calls).toEqual([
    ["user/profile", {}, { headers: { Cookie: cookie } }],
    ["user/status", {}, { headers: { Cookie: cookie } }],
    ["admins"],
    ["inspect/scan-height"],
    ["inspect/relay-scan-height"],
  ]);
  const props = { id: "normalized", user: "author", detail: { title: "post" } };
  page.resolve({ props });
  const route = {
    id: "0",
    isList: true,
    listPageType: "referenda",
    isDetail: true,
    type: "referenda",
  };
  expect((await result).props).toEqual({
    ...route,
    pathname: "/referenda/0",
    chain: process.env.CHAIN,
    user: responses["user/profile"],
    userStatus: responses["user/status"],
    admins: ["admin"],
    connectedAccount: { address: "alice" },
    themeMode: "dark",
    navCollapsed: "false",
    navSubmenuVisible: "{}",
    pageProperties: {
      ...route,
      userAgent: "browser",
      scanHeight: 0,
      relayScanHeight: 42,
      props,
    },
  });
});

it("keeps defaults for malformed preferences and unavailable common data", async () => {
  const req = { headers: { cookie: "connected-account=%ZZ" } };
  const { props } = await withCommonProps()(request({ req }));
  expect(backendApi.fetch).not.toHaveBeenCalledWith(
    "inspect/relay-scan-height",
  );
  expect(props).toMatchObject({
    connectedAccount: null,
    user: null,
    userStatus: null,
    admins: [],
    themeMode: null,
    navCollapsed: "true",
    navSubmenuVisible: "{}",
    pageProperties: {
      userAgent: "",
      scanHeight: null,
      relayScanHeight: null,
      props: { id: "0" },
    },
  });
});

it.each([
  { notFound: true },
  { redirect: { destination: "/other", permanent: false } },
])(
  "preserves page overrides before the settings redirect %j",
  async (override) => {
    expect(
      await withCommonProps(async () => override)(
        request({ resolvedUrl: "/settings/account" }),
      ),
    ).toBe(override);
  },
);

it("redirects anonymous settings requests except unsubscribe links", async () => {
  const load = withCommonProps();
  const context = request({ resolvedUrl: "/settings/notifications" });
  expect((await load(context)).redirect.destination).toBe("/");
  expect(
    (await load({ ...context, query: { unsubscribe: "yes" } })).redirect,
  ).toBeUndefined();
  backendApi.fetch.mockResolvedValueOnce({ result: { name: "viewer" } });
  expect((await load(context)).redirect).toBeUndefined();
});
