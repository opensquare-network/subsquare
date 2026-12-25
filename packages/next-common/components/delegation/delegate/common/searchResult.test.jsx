// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import SearchResult from "./searchResult";

function Members({ delegates }) {
  return delegates[0].address;
}
function DelegateButton({ children }) {
  return <button>{children}</button>;
}
function Search({ searchAddress }) {
  return (
    <SearchResult
      searchAddress={searchAddress}
      Members={Members}
      DelegateButton={DelegateButton}
    />
  );
}
vi.mock("./loadable", () => ({
  default: ({ delegates, children }) => (delegates ? children : "loading"),
}));
vi.mock("next-common/components/noData", () => ({
  default: ({ text }) => text,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Referenda: "Referenda",
  Democracy: "Democracy",
  useModuleTab: () => tab,
}));
vi.mock("./refreshContext", () => ({
  useDelegatesRefresh: () => ({ revision: 0 }),
}));

let root, host, tab;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  tab = "Referenda";
  vi.useFakeTimers();
  host = document.createElement("div");
  root = createRoot(host);
  backendApi.fetch.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function search(address) {
  await act(async () => root.render(<Search searchAddress={address} />));
  await act(async () => vi.advanceTimersByTimeAsync(500));
}

it("keeps the last search when the previous address resolves late", async () => {
  const first = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ result: { address: "B" } });
  await search("A");
  await search("B");
  expect(host.textContent).toBe("B");
  await act(async () => first.resolve({ result: { address: "A" } }));
  expect(host.textContent).toBe("B");
});

it("clears the previous search while debouncing and distinguishes an empty result", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: { address: "A" } })
    .mockResolvedValueOnce({ result: null });
  await search("A");
  await act(async () => root.render(<Search searchAddress="B" />));
  expect(host.textContent).toBe("loading");
  await act(async () => vi.advanceTimersByTimeAsync(499));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(host.textContent).toContain("Still Delegate");
});

it.each(["Democracy", "Referenda"])(
  "shows retry for failed %s searches, and Still Delegate only after a confirmed miss",
  async (module) => {
    tab = module;
    backendApi.fetch
      .mockResolvedValueOnce({ error: { status: 503 } })
      .mockResolvedValueOnce({ error: { status: 404 } });
    await search("A");
    expect(host.textContent).toContain("Failed to look up delegate.");
    await act(async () => host.querySelector("button").click());
    expect(host.textContent).toContain("Still Delegate");
    expect(backendApi.fetch.mock.calls.map(([path]) => path)).toEqual(
      Array(2).fill(`delegation/${module.toLowerCase()}/delegates/A`),
    );
  },
);
