// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import CheckUnFinalizedBase from "./checkUnFinalizedBase";

const router = {
  asPath: "/referenda/0?tab=timeline",
  replace: vi.fn(),
  reload: vi.fn(),
};
const fetchChain = vi.fn();
const checkPallet = vi.fn();
let api, root, container;
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api, checkPallet }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("../assets/imgs/icons/block-loading.svg", () => ({
  default: () => null,
}));
vi.mock("./styled/notFound", () => ({ Wrapper: "section", H2: "h2", P: "p" }));
vi.mock("./notFound", () => ({ default: () => "Page Not Found" }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  api = {};
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
const render = async (id = 0, canCheck = true) =>
  act(async () =>
    root.render(
      <CheckUnFinalizedBase
        serverPostUrl={`gov2/referendums/${id}`}
        onChainDataFetcher={fetchChain}
        canCheck={canCheck}
      />,
    ),
  );
const advance = async (ms) => act(async () => vi.advanceTimersByTimeAsync(ms));

it("checks existence before claiming indexing, then polls without overlapping and refreshes the same URL", async () => {
  const chain = Promise.withResolvers();
  const first = Promise.withResolvers();
  fetchChain.mockReturnValue(chain.promise);
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ result: { _id: "post" } });
  await render();
  expect(container.textContent).toContain("Checking the blockchain");
  expect(backendApi.fetch).not.toHaveBeenCalled();
  await act(async () => chain.resolve(0));
  expect(container.textContent).toContain("Waiting for indexing");
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "gov2/referendums/0",
    {},
    { signal: expect.any(AbortSignal) },
  );
  await advance(8000);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await act(async () => first.resolve({ error: { status: 404 } }));
  await advance(5999);
  expect(router.replace).not.toHaveBeenCalled();
  await advance(1);
  expect(router.replace).toHaveBeenCalledWith(router.asPath);
  await advance(30000);
  expect(router.replace).toHaveBeenCalledOnce();
});

it("offers retry if the router cannot refresh an indexed record", async () => {
  fetchChain.mockResolvedValue({});
  backendApi.fetch.mockResolvedValue({ result: { _id: "post" } });
  router.replace.mockResolvedValue(false);
  await render();
  expect(container.textContent).toContain("Details temporarily unavailable");
  expect(router.replace).toHaveBeenCalledOnce();
});

it("shows missing without polling for absent chain storage", async () => {
  fetchChain.mockResolvedValue(undefined);
  await render();
  expect(container.textContent).toBe("Page Not Found");
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("does not wait for a node for a route without a storage key", async () => {
  api = null;
  await render("object-id", false);
  expect(container.textContent).toBe("Page Not Found");
  expect(fetchChain).not.toHaveBeenCalled();
});

it("shows a retry after a rejected chain check", async () => {
  fetchChain.mockRejectedValue(new Error("rpc error"));
  await render();
  expect(container.textContent).toContain("Couldn’t check the blockchain");
  container.querySelector("button").click();
  expect(router.reload).toHaveBeenCalledOnce();
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("handles a missing node, recovery and a late chain response", async () => {
  api = null;
  await render();
  await advance(15000);
  expect(container.textContent).toContain("Couldn’t check the blockchain");
  api = {};
  const old = Promise.withResolvers();
  fetchChain.mockReturnValueOnce(old.promise).mockResolvedValueOnce(null);
  await render();
  expect(container.textContent).toContain("Checking");
  api = {};
  await render();
  await act(async () => old.resolve({}));
  expect(container.textContent).toBe("Page Not Found");
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it.each([{ error: { status: 503 } }, { result: [] }, { result: {} }])(
  "stops polling on unavailable or invalid results %j",
  async (response) => {
    fetchChain.mockResolvedValue({});
    backendApi.fetch.mockResolvedValue(response);
    await render();
    expect(container.textContent).toContain("Details temporarily unavailable");
    await advance(30000);
    expect(backendApi.fetch).toHaveBeenCalledOnce();
    expect(router.replace).not.toHaveBeenCalled();
  },
);

it("aborts a stalled backend request and ignores the late response", async () => {
  const slow = Promise.withResolvers();
  fetchChain.mockResolvedValue({});
  backendApi.fetch.mockReturnValue(slow.promise);
  await render();
  await advance(15000);
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  await act(async () => slow.resolve({ result: { _id: "late" } }));
  expect(container.textContent).toContain("Details temporarily unavailable");
  expect(router.replace).not.toHaveBeenCalled();
});

it("aborts the previous route and clears the next poll on unmount", async () => {
  const old = Promise.withResolvers();
  fetchChain.mockResolvedValue({});
  backendApi.fetch
    .mockReturnValueOnce(old.promise)
    .mockResolvedValue({ result: null });
  await render();
  await render(1);
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  await act(async () => old.resolve({ result: { _id: "old" } }));
  expect(router.replace).not.toHaveBeenCalled();
  act(() => root.render(null));
  await advance(30000);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});
