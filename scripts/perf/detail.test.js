import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { getOpenGovReferendumServerSideProps } from "next-common/services/serverSide/referenda/detail";
import { getBountyServerSideProps } from "next-common/services/serverSide/bounty";
import { getTreasurySpendServerSideProps } from "next-common/services/serverSide/treasurySpend";
import { getChildBountyServerSideProps } from "next-common/services/serverSide/childBounty";

// Exercise the actual SSR loaders and HTTP adapter with the Polkadot module set.
vi.mock("next-common/utils/constants", () => ({
  IS_SERVER: true,
  CACHE_KEY: {
    authToken: "auth-token",
    connectedAccount: "connected-account",
    themeMode: "theme-mode",
    navCollapsed: "nav-collapsed",
    navSubmenuVisible: "nav-submenu-visible",
  },
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { referenda: true }, assethubMigration: true }),
}));
vi.hoisted(() => {
  vi.stubEnv("NEXT_PUBLIC_API_END_POINT", "https://frontend.invalid/");
  vi.stubEnv("NEXT_PUBLIC_BACKEND_API_END_POINT", "https://backend.invalid/");
});

const routes = [
  {
    path: "referenda",
    api: "gov2/referendums",
    id: "1982",
    load: getOpenGovReferendumServerSideProps,
    requests: 12,
  },
  {
    path: "treasury/bounties",
    id: "17",
    load: getBountyServerSideProps("bounties"),
    requests: 13,
  },
  {
    path: "treasury/spends",
    id: "100",
    load: getTreasurySpendServerSideProps("treasury"),
    requests: 9,
  },
  {
    path: "treasury/child-bounties",
    id: "17_0",
    load: getChildBountyServerSideProps("childBounties"),
    requests: 9,
  },
];

function request({ path, id }, mode, cookie) {
  const headers = mode === "data" ? { "x-nextjs-data": "1" } : {};
  if (cookie) headers.cookie = cookie;
  return {
    req: { headers },
    res: { statusCode: 200, setHeader: vi.fn() },
    resolvedUrl: `/${path}/${id}`,
    params: { id },
    query: { id },
  };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
afterAll(() => vi.unstubAllEnvs());

function simulatedDelay(path, detail) {
  if (path === detail) return 80;
  if (path === "/overview/summary") return 100;
  return 40;
}

describe.each(["html", "data"])("Polkadot %s SSR", (mode) => {
  it.each(routes)(
    "$path stays within its signed-in request and latency budgets",
    async (route) => {
      vi.useFakeTimers();
      const start = Date.now();
      const calls = [];
      const detail = `/${route.api ?? route.path}/${route.id}`;
      const comments = `/${route.api ?? route.path}/post-id/comments`;
      vi.stubGlobal("fetch", async ({ pathname }) => {
        calls.push({ path: pathname, start: Date.now() - start });
        const ms = simulatedDelay(pathname, detail);
        await new Promise((resolve) => setTimeout(resolve, ms));
        return Response.json(pathname === detail ? { _id: "post-id" } : {});
      });
      const pending = route
        .load(request(route, mode, "auth-token=test-only"))
        .then(({ props }) => ({ props, elapsed: Date.now() - start }));
      await vi.runAllTimersAsync();
      const { props, elapsed } = await pending;
      expect(props.pageProperties.props.detail._id).toBe("post-id");
      expect(calls).toHaveLength(route.requests);
      expect(new Set(calls.map((call) => call.path)).size).toBe(route.requests);
      expect(calls).toContainEqual({ path: detail, start: 0 });
      expect(calls).toContainEqual({ path: comments, start: 80 });
      expect(calls.map(({ path }) => path)).toEqual(
        expect.arrayContaining([
          "/user/profile",
          "/user/status",
          "/admins",
          "/overview/summary",
          "/gov2/tracks/summary",
        ]),
      );
      for (const call of calls.filter((call) => call.path !== comments)) {
        expect(call.start, call.path).toBeLessThanOrEqual(
          mode === "data" ? 0 : 20,
        );
      }
      // Detail plus comments take 120 ms. Serializing the summary would take 180 ms.
      expect(elapsed).toBeLessThanOrEqual(120);
    },
  );

  it("returns an unavailable referendum without waiting for optional responses", async () => {
    vi.useFakeTimers();
    const route = routes[0];
    const calls = [];
    vi.stubGlobal("fetch", async ({ pathname }, { signal }) => {
      calls.push({ pathname, signal });
      if (pathname === `/${route.api}/${route.id}`) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return Response.json({}, { status: 503 });
      }
      if (signal) {
        return new Promise((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          }),
        );
      }
      return Response.json({});
    });
    const ctx = request(route, mode, "auth-token=test-only");
    const done = vi.fn();
    const result = route.load(ctx).then(done);
    await vi.advanceTimersByTimeAsync(50);
    expect(done).toHaveBeenCalledOnce();
    await result;
    expect(ctx.res.statusCode).toBe(mode === "html" ? 503 : 200);
    expect(calls).toHaveLength(11);
    expect(calls.filter(({ signal }) => signal?.aborted)).toHaveLength(5);
    expect(calls.some(({ pathname }) => pathname.endsWith("/comments"))).toBe(
      false,
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

function installAnonymousFetch() {
  const fetchLive = globalThis.fetch;
  const origin = "https://polkadot-api.subsquare.io";
  vi.stubGlobal("fetch", (url, options = {}) => {
    if (
      url.origin !== "https://backend.invalid" ||
      (options.method ?? "GET") !== "GET"
    )
      throw new Error("Unexpected SSR request");
    const timeout = AbortSignal.timeout(12000);
    const signal = options.signal
      ? AbortSignal.any([options.signal, timeout])
      : timeout;
    // Only forward the path. Never send a cookie or follow redirects.
    return fetchLive(origin + url.pathname + url.search, {
      signal,
      redirect: "error",
    });
  });
}

async function measure(route, mode, sample) {
  const original = backendApi.fetch.bind(backendApi);
  const calls = [];
  const start = performance.now();
  const elapsed = () => Math.round(performance.now() - start);
  const spy = vi
    .spyOn(backendApi, "fetch")
    .mockImplementation(async (path, ...args) => {
      const call = { path, start: elapsed() };
      calls.push(call);
      const response = await original(path, ...args);
      call.end = elapsed();
      call.status = response.error?.status ?? 200;
      return response;
    });
  try {
    const { props } = await route.load(request(route, mode));
    console.log(
      JSON.stringify({
        route: route.path,
        mode,
        sample,
        ms: elapsed(),
        requests: calls.length,
        calls,
      }),
    );
    expect(props.pageProperties.props.detail?._id).toBeTruthy();
    for (const call of calls) {
      if (call.path === "user/profile" && call.status === 401) continue;
      expect(call.status, call.path).toBe(200);
    }
  } finally {
    spy.mockRestore();
  }
}

if (process.env.MEASURE_POLKADOT_SSR === "1") {
  it.each(routes)(
    "reports anonymous $path SSR timings",
    async (route) => {
      installAnonymousFetch();
      for (const mode of ["html", "data"]) {
        for (let sample = 1; sample <= 3; sample++)
          await measure(route, mode, sample);
      }
    },
    180000,
  );
}
