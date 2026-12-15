// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import AllianceAnnouncementPostProvider from "next-common/context/post/AllianceAnnouncementPostProvider";
import { usePostTitle } from "next-common/context/post";
import useSubscribeAnnouncement from "./useSubscribeAnnouncement";

vi.mock("next-common/context/page", () => ({ usePageProperties: () => ({}) }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));

let root, container;
function Probe() {
  useSubscribeAnnouncement();
  return usePostTitle();
}
function render(post) {
  act(() =>
    root.render(
      <AllianceAnnouncementPostProvider post={post}>
        <Probe />
      </AllianceAnnouncementPostProvider>,
    ),
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});
it("polls by height and CID, aborts a late response on navigation and stops at removal", async () => {
  const old = Promise.withResolvers();
  const active = { height: 0, cid: "bafy1", onchainData: { isFinal: false } };
  const next = { ...active, cid: "bafy2" };
  backendApi.fetch.mockReturnValueOnce(old.promise).mockResolvedValue({
    result: {
      ...next,
      title: "Removed",
      onchainData: { state: { state: "Removed" } },
    },
  });
  render(active);
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  const [path, , { signal }] = backendApi.fetch.mock.calls[0];
  expect(path).toBe("alliance/announcements/0_bafy1");
  render(next);
  expect(signal.aborted).toBe(true);
  await act(async () => old.resolve({ result: active }));
  expect(container.textContent).toBe("bafy2");
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(container.textContent).toBe("Removed");
  await act(async () => vi.advanceTimersByTimeAsync(18000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
});
it("never polls without a valid identifier", async () => {
  render({ cid: "bafy" });
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(backendApi.fetch).not.toHaveBeenCalled();
});
