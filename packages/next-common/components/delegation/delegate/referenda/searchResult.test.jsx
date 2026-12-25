// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import SearchResult from "./searchResult";

vi.mock("./members", () => ({
  default: ({ delegates }) => delegates[0].address,
}));
vi.mock("../common/loadable", () => ({
  default: ({ delegates, children }) => (delegates ? children : "loading"),
}));
vi.mock("next-common/components/noData", () => ({ default: () => "empty" }));
vi.mock(
  "next-common/components/summary/allDelegation/newDelegateButton",
  () => ({ default: () => null }),
);
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/components/profile/votingHistory/common", () => ({
  Referenda: "Referenda",
  Democracy: "Democracy",
  useModuleTab: () => "Referenda",
}));
vi.mock("./refreshContext", () => ({
  useReferendaDelegatesRefresh: () => ({ revision: 0 }),
}));
vi.mock("react-redux", () => ({ useSelector: () => 0 }));

let root, host;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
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
  await act(async () => root.render(<SearchResult searchAddress={address} />));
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
  await act(async () => root.render(<SearchResult searchAddress="B" />));
  expect(host.textContent).toBe("loading");
  await act(async () => vi.advanceTimersByTimeAsync(499));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  await act(async () => vi.advanceTimersByTimeAsync(1));
  expect(host.textContent).toBe("empty");
});
