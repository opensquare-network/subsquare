// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { getOrCreateStorage } from "next-common/utils/indexedDB/voteCalls";
import useVoteCalls from "./useVoteCalls";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/indexedDB/voteCalls", async (original) => ({
  ...(await original()),
  getOrCreateStorage: vi.fn(),
}));

const aye = {
  isStandard: true,
  voter: "Alice",
  vote: { vote: { isAye: true } },
};
const cached = { ...aye, voter: "Bob" };
let root, current, cache, remote, storage;
function Reader({ index }) {
  current = useVoteCalls(index);
  return null;
}
async function visit(index) {
  await act(async () => root.render(<Reader index={index} />));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  cache = Promise.withResolvers();
  remote = Promise.withResolvers();
  storage = {
    getItem: async (key) => (key === "Aye" ? cache.promise : []),
    setItem: vi.fn().mockResolvedValue(undefined),
  };
  getOrCreateStorage.mockReturnValue(storage);
  backendApi.fetch.mockReturnValue(remote.promise);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("never lets a delayed IndexedDB result replace the server response", async () => {
  await visit(0);
  await act(async () => remote.resolve({ result: [aye] }));
  await act(async () => cache.resolve([cached]));
  expect(current.result.allAye).toEqual([aye]);
  expect(current.isLoading).toBe(false);
  expect(storage.setItem).toHaveBeenCalledWith("Aye", [aye]);
  expect(storage.setItem).toHaveBeenCalledTimes(3);
});

it("shows cached calls until even an empty server response arrives", async () => {
  await visit(0);
  await act(async () => cache.resolve([cached]));
  expect(current.result.allAye).toEqual([cached]);
  expect(current.isLoading).toBe(true);
  await act(async () => remote.resolve({ result: [] }));
  expect(current.result.allAye).toEqual([]);
  expect(current.isLoading).toBe(false);
});

it("ignores old reads on navigation and tolerates unavailable storage", async () => {
  await visit(0);
  getOrCreateStorage.mockReturnValue(null);
  backendApi.fetch.mockResolvedValue({ result: [aye] });
  await visit(1);
  await act(async () => {
    remote.resolve({ result: [cached] });
    cache.resolve([cached]);
  });
  expect(current.result.allAye).toEqual([aye]);
  expect(storage.setItem).not.toHaveBeenCalled();
});
